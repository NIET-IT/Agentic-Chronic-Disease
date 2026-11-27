"""Thread-safe PostgreSQL (primary) and SQLite (fallback) database manager and schema initialization."""

import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator, List, Optional, Tuple
from urllib.parse import urlparse, urlunparse

from backend.core.config import DATABASE_DIR, DATABASE_PATH, DATABASE_URL
from backend.core.logging import logger

try:
    import psycopg2
    from psycopg2 import sql as pg_sql
    from psycopg2.extras import RealDictCursor
    from psycopg2.pool import ThreadedConnectionPool
except ImportError:  # pragma: no cover - optional only when PostgreSQL is unused
    psycopg2 = None
    pg_sql = None
    RealDictCursor = None
    ThreadedConnectionPool = None

_local = threading.local()
_pool_lock = threading.Lock()
_pg_pool: Any = None
_pg_pool_dsn: str = ""


def is_postgres_url(url: str = DATABASE_URL) -> bool:
    """Return True when a PostgreSQL connection URL is configured."""
    lowered = (url or "").strip().lower()
    return lowered.startswith(("postgresql://", "postgres://", "postgresql+psycopg2://"))


def _normalize_postgres_url(url: str) -> str:
    """Normalize SQLAlchemy-style URLs into a standard psycopg2 DSN."""
    cleaned = url.strip()
    if cleaned.startswith("postgresql+psycopg2://"):
        return "postgresql://" + cleaned[len("postgresql+psycopg2://"):]
    if cleaned.startswith("postgres://"):
        return "postgresql://" + cleaned[len("postgres://"):]
    return cleaned


def _translate_qmark_sql(query: str) -> str:
    """Translate SQLite '?' placeholders to psycopg2 '%s' outside string literals."""
    out: List[str] = []
    in_single_quote = False
    i = 0
    n = len(query)
    while i < n:
        ch = query[i]
        if ch == "'":
            out.append(ch)
            if in_single_quote and i + 1 < n and query[i + 1] == "'":
                out.append("'")
                i += 2
                continue
            in_single_quote = not in_single_quote
        elif ch == "?" and not in_single_quote:
            out.append("%s")
        elif ch == "%" and not in_single_quote:
            out.append("%%")
        else:
            out.append(ch)
        i += 1
    return "".join(out)


class _PostgresCursorWrapper:
    """Adapter presenting a SQLite-compatible cursor surface over psycopg2 RealDictCursor."""

    def __init__(self, cursor: Any) -> None:
        self._cursor = cursor

    def execute(self, query: str, params: Tuple[Any, ...] = ()) -> "_PostgresCursorWrapper":
        pg_query = _translate_qmark_sql(query)
        self._cursor.execute(pg_query, params or None)
        return self

    def fetchone(self) -> Any:
        return self._cursor.fetchone()

    def fetchall(self) -> List[Any]:
        return self._cursor.fetchall()

    @property
    def rowcount(self) -> int:
        return self._cursor.rowcount

    def close(self) -> None:
        self._cursor.close()


class _PostgresConnectionWrapper:
    """Adapter allowing repository code using conn.execute / conn.cursor to run seamlessly on psycopg2."""

    def __init__(self, raw_conn: Any) -> None:
        self._conn = raw_conn

    def cursor(self) -> _PostgresCursorWrapper:
        return _PostgresCursorWrapper(self._conn.cursor(cursor_factory=RealDictCursor))

    def execute(self, query: str, params: Tuple[Any, ...] = ()) -> _PostgresCursorWrapper:
        cur = self.cursor()
        return cur.execute(query, params)

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()


def _ensure_postgres_database(dsn: str) -> None:
    """Create the target PostgreSQL database automatically if it does not yet exist."""
    if psycopg2 is None or pg_sql is None:
        raise RuntimeError(
            "psycopg2-binary is required for PostgreSQL connections. Install it via pip install psycopg2-binary."
        )

    parsed = urlparse(dsn)
    db_name = parsed.path.lstrip("/")
    if not db_name:
        return

    try:
        test_conn = psycopg2.connect(dsn)
        test_conn.close()
        return
    except psycopg2.OperationalError as exc:
        if "does not exist" not in str(exc).lower():
            raise

    admin_dsn = urlunparse(parsed._replace(path="/postgres"))
    admin_conn = psycopg2.connect(admin_dsn)
    try:
        admin_conn.autocommit = True
        with admin_conn.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
            if cur.fetchone() is None:
                cur.execute(
                    pg_sql.SQL("CREATE DATABASE {}").format(pg_sql.Identifier(db_name))
                )
                logger.info(f"Created PostgreSQL database '{db_name}'.")
    finally:
        admin_conn.close()


def _get_pg_pool(dsn: Optional[str] = None) -> Any:
    """Initialize or return the shared thread-safe PostgreSQL connection pool."""
    global _pg_pool, _pg_pool_dsn
    target_dsn = _normalize_postgres_url(dsn or DATABASE_URL)
    if psycopg2 is None or ThreadedConnectionPool is None:
        raise RuntimeError(
            "psycopg2-binary is required for PostgreSQL connections. Install it via pip install psycopg2-binary."
        )

    with _pool_lock:
        if _pg_pool is None or _pg_pool_dsn != target_dsn:
            if _pg_pool is not None:
                _pg_pool.closeall()
            _ensure_postgres_database(target_dsn)
            _pg_pool = ThreadedConnectionPool(
                minconn=1,
                maxconn=10,
                dsn=target_dsn,
            )
            _pg_pool_dsn = target_dsn
            logger.info("Initialized PostgreSQL ThreadedConnectionPool.")
    return _pg_pool


def ensure_database_directory() -> None:
    """Ensure that the local SQLite database directory exists."""
    DATABASE_DIR.mkdir(parents=True, exist_ok=True)


def get_connection(db_path: Path = DATABASE_PATH) -> sqlite3.Connection:
    """
    Retrieve or create a thread-local SQLite connection with optimal pragmas.
    Used when DATABASE_URL is not configured or an explicit SQLite path is passed.
    """
    ensure_database_directory()
    if (
        not hasattr(_local, "connection")
        or _local.connection is None
        or _local.db_path != str(db_path)
    ):
        if hasattr(_local, "connection") and _local.connection is not None:
            try:
                _local.connection.close()
            except Exception:
                pass
        conn = sqlite3.connect(
            str(db_path),
            timeout=30.0,
            check_same_thread=False,
        )
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        _local.connection = conn
        _local.db_path = str(db_path)
    return _local.connection


@contextmanager
def get_db(
    db_path: Optional[Path] = None,
    database_url: Optional[str] = None,
) -> Generator[Any, None, None]:
    """Context manager yielding a PostgreSQL (pooled) or SQLite connection with safe commit/rollback."""
    effective_url = DATABASE_URL if database_url is None else database_url
    if db_path is None and is_postgres_url(effective_url):
        pool = _get_pg_pool(effective_url)
        raw_conn = pool.getconn()
        broken = False
        try:
            yield _PostgresConnectionWrapper(raw_conn)
            raw_conn.commit()
        except Exception:
            try:
                raw_conn.rollback()
            except Exception:
                broken = True
            raise
        finally:
            pool.putconn(raw_conn, close=broken or bool(raw_conn.closed))
        return

    conn = get_connection(db_path or DATABASE_PATH)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise


def _schema_ddl(use_postgres: bool) -> List[str]:
    """Generate schema creation DDL statements compatible with PostgreSQL or SQLite."""
    pk_col = "SERIAL PRIMARY KEY" if use_postgres else "INTEGER PRIMARY KEY AUTOINCREMENT"
    float_col = "DOUBLE PRECISION" if use_postgres else "REAL"

    return [
        """
        CREATE TABLE IF NOT EXISTS patients (
            patient_id TEXT PRIMARY KEY,
            name TEXT,
            age {float_col},
            sex INTEGER,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """.format(float_col=float_col),
        """
        CREATE TABLE IF NOT EXISTS assessments (
            id {pk_col},
            assessment_id TEXT UNIQUE NOT NULL,
            patient_id TEXT NOT NULL,
            condition TEXT NOT NULL,
            prediction INTEGER NOT NULL,
            probability {float_col} NOT NULL,
            risk_tier TEXT NOT NULL,
            risk_color TEXT NOT NULL,
            threshold {float_col} NOT NULL,
            urgency TEXT,
            input_features TEXT NOT NULL,
            feature_contributions TEXT NOT NULL,
            top_risk_factors TEXT NOT NULL,
            top_protective_factors TEXT NOT NULL,
            clinical_alerts TEXT,
            diagnostic_workup TEXT,
            lifestyle_plan TEXT,
            discussion_points TEXT,
            reasoning_trace TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
        )
        """.format(pk_col=pk_col, float_col=float_col),
        """
        CREATE TABLE IF NOT EXISTS comprehensive_assessments (
            id {pk_col},
            comprehensive_id TEXT UNIQUE NOT NULL,
            patient_id TEXT NOT NULL,
            overall_urgency TEXT NOT NULL,
            diabetes_assessment_id TEXT,
            heart_disease_assessment_id TEXT,
            cardiometabolic_synergy_alerts TEXT NOT NULL,
            integrated_management_plan TEXT NOT NULL,
            reasoning_trace TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
            FOREIGN KEY (diabetes_assessment_id) REFERENCES assessments(assessment_id) ON DELETE SET NULL,
            FOREIGN KEY (heart_disease_assessment_id) REFERENCES assessments(assessment_id) ON DELETE SET NULL
        )
        """.format(pk_col=pk_col),
        """
        CREATE TABLE IF NOT EXISTS audit_logs (
            id {pk_col},
            action TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            details TEXT,
            created_at TEXT NOT NULL
        )
        """.format(pk_col=pk_col),
        """
        CREATE TABLE IF NOT EXISTS clinicians (
            id {pk_col},
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            license_id TEXT,
            specialty TEXT,
            hospital TEXT,
            approval_status TEXT NOT NULL DEFAULT 'pending',
            reviewed_at TEXT,
            created_at TEXT NOT NULL
        )
        """.format(pk_col=pk_col),
        "CREATE INDEX IF NOT EXISTS idx_assessments_patient_id ON assessments(patient_id)",
        "CREATE INDEX IF NOT EXISTS idx_assessments_condition ON assessments(condition)",
        "CREATE INDEX IF NOT EXISTS idx_assessments_created_at ON assessments(created_at)",
        "CREATE INDEX IF NOT EXISTS idx_comp_patient_id ON comprehensive_assessments(patient_id)",
        "CREATE INDEX IF NOT EXISTS idx_clinicians_email ON clinicians(email)",
    ]


def _ensure_clinician_approval_columns(conn: Any, use_postgres: bool) -> None:
    """Backfill approval_status and reviewed_at columns on existing clinicians tables."""
    if use_postgres:
        conn.execute(
            "ALTER TABLE clinicians ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'"
        )
        conn.execute(
            "ALTER TABLE clinicians ADD COLUMN IF NOT EXISTS reviewed_at TEXT"
        )
    else:
        existing_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(clinicians)").fetchall()
        }
        if "approval_status" not in existing_cols:
            conn.execute(
                "ALTER TABLE clinicians ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'pending'"
            )
        if "reviewed_at" not in existing_cols:
            conn.execute("ALTER TABLE clinicians ADD COLUMN reviewed_at TEXT")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_clinicians_approval_status ON clinicians(approval_status)"
    )


def init_db(db_path: Optional[Path] = None, database_url: Optional[str] = None) -> None:
    """Initialize all clinical tables and indexes on PostgreSQL or SQLite."""
    effective_url = DATABASE_URL if database_url is None else database_url
    use_postgres = db_path is None and is_postgres_url(effective_url)
    with get_db(db_path=db_path, database_url=database_url) as conn:
        for stmt in _schema_ddl(use_postgres=use_postgres):
            conn.execute(stmt)
        _ensure_clinician_approval_columns(conn, use_postgres=use_postgres)

    if use_postgres:
        parsed = urlparse(_normalize_postgres_url(effective_url))
        target = f"postgresql://{parsed.hostname}:{parsed.port or 5432}{parsed.path}"
    else:
        target = str(db_path or DATABASE_PATH)
    logger.info(f"Database schema verified and initialized at {target}")


def check_database_health() -> Tuple[str, str]:
    """Probe database connectivity and return (backend_name, status_label)."""
    backend = "postgresql" if is_postgres_url(DATABASE_URL) else "sqlite"
    try:
        with get_db() as conn:
            conn.execute("SELECT 1")
        return backend, f"connected ({backend})"
    except Exception as exc:
        logger.error(f"Database health probe failed ({backend}): {exc}")
        return backend, f"disconnected ({backend}): {exc}"
