"""
SQLite-to-PostgreSQL migration utility for the ChronicCare AI database.

Usage:
    python -m backend.db.migrate_sqlite_to_postgres
"""

from __future__ import annotations

import argparse
import sqlite3
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

from backend.core.config import DATABASE_PATH, DATABASE_URL
from backend.db.database import get_db, init_db, is_postgres_url


# Table transfer specifications in foreign-key dependency order.
# Tuples: (table_name, columns, conflict_column_or_none)
_MIGRATION_TABLES: List[Tuple[str, Tuple[str, ...], Optional[str]]] = [
    (
        "patients",
        ("patient_id", "name", "age", "sex", "created_at", "updated_at"),
        "patient_id",
    ),
    (
        "clinicians",
        (
            "name",
            "email",
            "password_hash",
            "license_id",
            "specialty",
            "hospital",
            "approval_status",
            "reviewed_at",
            "created_at",
        ),
        "email",
    ),
    (
        "assessments",
        (
            "assessment_id",
            "patient_id",
            "condition",
            "prediction",
            "probability",
            "risk_tier",
            "risk_color",
            "threshold",
            "urgency",
            "input_features",
            "feature_contributions",
            "top_risk_factors",
            "top_protective_factors",
            "clinical_alerts",
            "diagnostic_workup",
            "lifestyle_plan",
            "discussion_points",
            "reasoning_trace",
            "created_at",
        ),
        "assessment_id",
    ),
    (
        "comprehensive_assessments",
        (
            "comprehensive_id",
            "patient_id",
            "overall_urgency",
            "diabetes_assessment_id",
            "heart_disease_assessment_id",
            "cardiometabolic_synergy_alerts",
            "integrated_management_plan",
            "reasoning_trace",
            "created_at",
        ),
        "comprehensive_id",
    ),
    (
        "audit_logs",
        ("action", "entity_type", "entity_id", "details", "created_at"),
        None,
    ),
]


def _sqlite_table_exists(conn: sqlite3.Connection, table_name: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        (table_name,),
    ).fetchone()
    return row is not None


def _sqlite_columns(conn: sqlite3.Connection, table_name: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({table_name})").fetchall()
    return {row["name"] for row in rows}


def _read_sqlite_rows(
    sqlite_conn: sqlite3.Connection,
    table_name: str,
    columns: Iterable[str],
) -> List[Tuple[object, ...]]:
    """Reads requested columns from a SQLite table, filling absent legacy columns with None."""
    if not _sqlite_table_exists(sqlite_conn, table_name):
        return []

    available = _sqlite_columns(sqlite_conn, table_name)
    col_list = list(columns)
    select_exprs = []
    for col in col_list:
        if col in available:
            if col == "approval_status":
                select_exprs.append("COALESCE(approval_status, 'pending') AS approval_status")
            else:
                select_exprs.append(col)
        elif col == "approval_status":
            select_exprs.append("'pending' AS approval_status")
        else:
            select_exprs.append(f"NULL AS {col}")
    rows = sqlite_conn.execute(
        f"SELECT {', '.join(select_exprs)} FROM {table_name}"
    ).fetchall()
    return [tuple(row[col] for col in col_list) for row in rows]


def _audit_row_exists(pg_conn: object, values: Tuple[object, ...]) -> bool:
    row = pg_conn.execute(
        """
        SELECT 1 FROM audit_logs
        WHERE action IS NOT DISTINCT FROM ?
          AND entity_type IS NOT DISTINCT FROM ?
          AND entity_id IS NOT DISTINCT FROM ?
          AND details IS NOT DISTINCT FROM ?
          AND created_at IS NOT DISTINCT FROM ?
        LIMIT 1
        """,
        values,
    ).fetchone()
    return row is not None


def _backfill_missing_patients(
    sqlite_conn: sqlite3.Connection,
    pg_conn: object,
) -> int:
    """Create stub patient rows for legacy SQLite assessments lacking a parent patient record."""
    missing: Dict[str, str] = {}
    for table_name in ("assessments", "comprehensive_assessments"):
        if not _sqlite_table_exists(sqlite_conn, table_name):
            continue
        rows = sqlite_conn.execute(
            f"SELECT patient_id, created_at FROM {table_name} WHERE patient_id IS NOT NULL"
        ).fetchall()
        for row in rows:
            pid = row["patient_id"]
            if pid not in missing:
                missing[pid] = row["created_at"]

    inserted = 0
    for pid, created_at in missing.items():
        cur = pg_conn.execute(
            """
            INSERT INTO patients (patient_id, name, age, sex, created_at, updated_at)
            VALUES (?, ?, NULL, NULL, ?, ?)
            ON CONFLICT (patient_id) DO NOTHING
            """,
            (pid, f"Patient {pid}", created_at, created_at),
        )
        if getattr(cur, "rowcount", 0) > 0:
            inserted += 1
    return inserted


def migrate_sqlite_to_postgres(
    sqlite_path: Path = DATABASE_PATH,
    database_url: Optional[str] = None,
) -> Dict[str, int]:
    """
    Initializes PostgreSQL schema and idempotently copies rows from SQLite.

    Args:
        sqlite_path: Path to source SQLite database file.
        database_url: Target PostgreSQL connection URL. Defaults to config DATABASE_URL.

    Returns:
        Dictionary mapping each table name to newly inserted row counts.
    """
    target_url = (database_url if database_url is not None else DATABASE_URL).strip()
    if not is_postgres_url(target_url):
        raise ValueError(
            "A valid PostgreSQL DATABASE_URL is required (e.g. "
            "'postgresql://postgres:password@127.0.0.1:5432/chronic_disease_db')."
        )

    init_db(db_path=None, database_url=target_url)

    migrated_counts: Dict[str, int] = {table: 0 for table, _, _ in _MIGRATION_TABLES}
    source_path = Path(sqlite_path)
    if not source_path.exists():
        return migrated_counts

    sqlite_conn = sqlite3.connect(str(source_path))
    sqlite_conn.row_factory = sqlite3.Row
    try:
        with get_db(db_path=None, database_url=target_url) as pg_conn:
            for table_name, columns, conflict_col in _MIGRATION_TABLES:
                if table_name == "assessments":
                    migrated_counts["patients"] += _backfill_missing_patients(
                        sqlite_conn, pg_conn
                    )
                rows = _read_sqlite_rows(sqlite_conn, table_name, columns)
                if not rows:
                    continue

                placeholders = ", ".join(["?"] * len(columns))
                col_sql = ", ".join(columns)
                if conflict_col:
                    insert_sql = (
                        f"INSERT INTO {table_name} ({col_sql}) "
                        f"VALUES ({placeholders}) "
                        f"ON CONFLICT ({conflict_col}) DO NOTHING"
                    )
                    for row_values in rows:
                        cur = pg_conn.execute(insert_sql, row_values)
                        if getattr(cur, "rowcount", 0) > 0:
                            migrated_counts[table_name] += 1
                else:
                    insert_sql = f"INSERT INTO {table_name} ({col_sql}) VALUES ({placeholders})"
                    for row_values in rows:
                        if _audit_row_exists(pg_conn, row_values):
                            continue
                        cur = pg_conn.execute(insert_sql, row_values)
                        if getattr(cur, "rowcount", 0) > 0:
                            migrated_counts[table_name] += 1
    finally:
        sqlite_conn.close()

    return migrated_counts


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Initialize PostgreSQL schema and migrate existing SQLite records."
    )
    parser.add_argument(
        "--sqlite-path",
        type=Path,
        default=DATABASE_PATH,
        help=f"Source SQLite database path (default: {DATABASE_PATH})",
    )
    parser.add_argument(
        "--database-url",
        type=str,
        default=None,
        help="Target PostgreSQL DATABASE_URL (defaults to .env / environment DATABASE_URL)",
    )
    args = parser.parse_args()

    counts = migrate_sqlite_to_postgres(
        sqlite_path=args.sqlite_path,
        database_url=args.database_url,
    )
    print("PostgreSQL schema initialized and migration complete:")
    for table_name, count in counts.items():
        print(f"  - {table_name}: {count} new row(s) migrated")


if __name__ == "__main__":
    main()
