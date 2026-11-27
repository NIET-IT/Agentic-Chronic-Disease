"""Repository pattern implementation for chronic disease clinical persistence."""

import hashlib
import hmac
import json
import secrets
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from backend.db.database import check_database_health, get_db
from backend.core.logging import logger

def _current_timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def _hash_password(password: str) -> str:
    """Create a salted PBKDF2-HMAC-SHA256 password hash."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"{salt.hex()}${digest.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        salt_hex, digest_hex = stored_hash.split("$", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except Exception:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return hmac.compare_digest(candidate, expected)

class ClinicalRepository:
    """Provides abstracted persistence operations for patient assessments and history."""

    @staticmethod
    def ensure_patient(
        patient_id: str,
        age: Optional[float] = None,
        sex: Optional[int] = None,
        name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Ensure a patient record exists; updates demographic information if provided."""
        now = _current_timestamp()
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM patients WHERE patient_id = ?", (patient_id,))
            existing = cursor.fetchone()
            if existing is None:
                cursor.execute(
                    """
                    INSERT INTO patients (patient_id, name, age, sex, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (patient_id, name, age, sex, now, now),
                )
            else:
                updated_age = age if age is not None else existing["age"]
                updated_sex = sex if sex is not None else existing["sex"]
                updated_name = name if name is not None else existing["name"]
                cursor.execute(
                    """
                    UPDATE patients
                    SET name = ?, age = ?, sex = ?, updated_at = ?
                    WHERE patient_id = ?
                    """,
                    (updated_name, updated_age, updated_sex, now, patient_id),
                )

        return ClinicalRepository.get_patient(patient_id) or {"patient_id": patient_id}

    @staticmethod
    def get_patient(patient_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve patient details by ID."""
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM patients WHERE patient_id = ?", (patient_id,))
            row = cursor.fetchone()
            if row:
                return dict(row)
        return None

    @staticmethod
    def list_patients(limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        """Retrieve a list of registered patients ordered by latest update."""
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM patients ORDER BY updated_at DESC LIMIT ? OFFSET ?",
                (limit, offset),
            )
            return [dict(r) for r in cursor.fetchall()]

    @staticmethod
    def save_assessment(
        patient_id: str,
        condition: str,
        prediction_data: Dict[str, Any],
        decision_data: Optional[Dict[str, Any]] = None,
        input_features: Optional[Dict[str, Any]] = None,
    ) -> str:
        """
        Persist a prediction result and optional decision support report.
        Returns the generated unique assessment_id.
        """
        # Ensure patient exists
        ClinicalRepository.ensure_patient(patient_id)

        assessment_id = f"ASM-{uuid.uuid4().hex[:8].upper()}"
        now = _current_timestamp()

        prob = float(prediction_data.get("probability", 0.0))
        pred = int(prediction_data.get("prediction", 0))
        risk_tier = str(prediction_data.get("risk_tier", "Unknown"))
        risk_color = str(prediction_data.get("risk_color", "#cccccc"))
        threshold = float(prediction_data.get("threshold", 0.50))

        feat_contrib = json.dumps(prediction_data.get("feature_contributions", []))
        top_risk = json.dumps(prediction_data.get("top_risk_factors", []))
        top_prot = json.dumps(prediction_data.get("top_protective_factors", []))
        features_json = json.dumps(input_features or {})

        urgency = None
        alerts_json = None
        workup_json = None
        lifestyle_json = None
        disc_json = None
        trace_json = None

        if decision_data:
            urgency = decision_data.get("urgency")
            alerts_json = json.dumps(decision_data.get("clinical_alerts", []))
            workup_json = json.dumps(decision_data.get("recommended_diagnostic_workup", []))
            lifestyle_json = json.dumps(decision_data.get("lifestyle_action_plan", []))
            disc_json = json.dumps(decision_data.get("clinical_discussion_points", []))
            trace_json = json.dumps(decision_data.get("reasoning_trace", []))

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO assessments (
                    assessment_id, patient_id, condition, prediction, probability,
                    risk_tier, risk_color, threshold, urgency, input_features,
                    feature_contributions, top_risk_factors, top_protective_factors,
                    clinical_alerts, diagnostic_workup, lifestyle_plan,
                    discussion_points, reasoning_trace, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    assessment_id,
                    patient_id,
                    condition,
                    pred,
                    prob,
                    risk_tier,
                    risk_color,
                    threshold,
                    urgency,
                    features_json,
                    feat_contrib,
                    top_risk,
                    top_prot,
                    alerts_json,
                    workup_json,
                    lifestyle_json,
                    disc_json,
                    trace_json,
                    now,
                ),
            )

        logger.info(f"Persisted assessment {assessment_id} for patient {patient_id} ({condition})")
        return assessment_id

    @staticmethod
    def get_assessment(assessment_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve a specific assessment by unique assessment_id with unpacked JSON fields."""
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM assessments WHERE assessment_id = ?", (assessment_id,))
            row = cursor.fetchone()
            if not row:
                return None
            data = dict(row)
            # Unpack JSON columns
            for col in [
                "input_features",
                "feature_contributions",
                "top_risk_factors",
                "top_protective_factors",
                "clinical_alerts",
                "diagnostic_workup",
                "lifestyle_plan",
                "discussion_points",
                "reasoning_trace",
            ]:
                if data.get(col):
                    try:
                        data[col] = json.loads(data[col])
                    except Exception:
                        pass
            return data

    @staticmethod
    def list_assessments(
        patient_id: Optional[str] = None,
        condition: Optional[str] = None,
        risk_tier: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        """Query and paginate past clinical assessments with optional filters."""
        query = "SELECT * FROM assessments WHERE 1=1"
        params: List[Any] = []

        if patient_id:
            query += " AND patient_id = ?"
            params.append(patient_id)
        if condition:
            query += " AND condition = ?"
            params.append(condition)
        if risk_tier:
            query += " AND risk_tier = ?"
            params.append(risk_tier)

        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(query, tuple(params))
            records = []
            for row in cursor.fetchall():
                data = dict(row)
                for col in ["input_features", "clinical_alerts", "reasoning_trace"]:
                    if data.get(col):
                        try:
                            data[col] = json.loads(data[col])
                        except Exception:
                            pass
                records.append(data)
            return records

    @staticmethod
    def save_comprehensive_assessment(
        patient_id: str,
        overall_urgency: str,
        dia_assessment_id: Optional[str],
        cad_assessment_id: Optional[str],
        synergy_alerts: List[Dict[str, Any]],
        integrated_plan: List[str],
        reasoning_trace: List[str],
    ) -> str:
        """Persist a multi-condition holistic cardiometabolic assessment."""
        ClinicalRepository.ensure_patient(patient_id)
        comp_id = f"COMP-{uuid.uuid4().hex[:8].upper()}"
        now = _current_timestamp()

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO comprehensive_assessments (
                    comprehensive_id, patient_id, overall_urgency,
                    diabetes_assessment_id, heart_disease_assessment_id,
                    cardiometabolic_synergy_alerts, integrated_management_plan,
                    reasoning_trace, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    comp_id,
                    patient_id,
                    overall_urgency,
                    dia_assessment_id,
                    cad_assessment_id,
                    json.dumps(synergy_alerts),
                    json.dumps(integrated_plan),
                    json.dumps(reasoning_trace),
                    now,
                ),
            )
        logger.info(f"Persisted comprehensive assessment {comp_id} for patient {patient_id}")
        return comp_id

    @staticmethod
    def get_comprehensive_assessment(comp_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve a comprehensive assessment with unpacked relations."""
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM comprehensive_assessments WHERE comprehensive_id = ?",
                (comp_id,),
            )
            row = cursor.fetchone()
            if not row:
                return None
            data = dict(row)
            for col in [
                "cardiometabolic_synergy_alerts",
                "integrated_management_plan",
                "reasoning_trace",
            ]:
                if data.get(col):
                    try:
                        data[col] = json.loads(data[col])
                    except Exception:
                        pass
            return data

    @staticmethod
    def list_comprehensive_assessments(
        patient_id: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        """Query past comprehensive multi-condition evaluations."""
        query = "SELECT * FROM comprehensive_assessments WHERE 1=1"
        params: List[Any] = []
        if patient_id:
            query += " AND patient_id = ?"
            params.append(patient_id)
        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(query, tuple(params))
            records = []
            for row in cursor.fetchall():
                data = dict(row)
                for col in ["cardiometabolic_synergy_alerts", "integrated_management_plan"]:
                    if data.get(col):
                        try:
                            data[col] = json.loads(data[col])
                        except Exception:
                            pass
                records.append(data)
            return records

    @staticmethod
    def register_clinician(
        name: str,
        email: str,
        password: str,
        license_id: Optional[str] = None,
        specialty: Optional[str] = None,
        hospital: Optional[str] = None,
        approval_status: str = "pending",
    ) -> Dict[str, Any]:
        """Register a new clinician account with hashed credentials (pending admin approval by default)."""
        normalized_email = email.strip().lower()
        clean_name = name.strip()
        if not normalized_email or not clean_name or len(password) < 6:
            raise ValueError("Valid name, email, and a password of at least 6 characters are required.")

        clean_status = (approval_status or "pending").strip().lower()
        if clean_status not in {"pending", "approved", "rejected"}:
            raise ValueError("Invalid clinician approval status.")

        now = _current_timestamp()
        reviewed_at = now if clean_status != "pending" else None
        pw_hash = _hash_password(password)
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, approval_status FROM clinicians WHERE email = ?",
                (normalized_email,),
            )
            existing = cursor.fetchone()
            if existing is not None:
                existing_status = (existing["approval_status"] or "pending").lower()
                if existing_status == "pending":
                    raise ValueError(
                        "An account with this email is already registered and pending admin approval."
                    )
                if existing_status == "rejected":
                    raise ValueError(
                        "Registration for this email was declined by an administrator."
                    )
                raise ValueError("An account with this email already exists. Please sign in.")

            cursor.execute(
                """
                INSERT INTO clinicians (
                    name, email, password_hash, license_id, specialty, hospital,
                    approval_status, reviewed_at, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    clean_name,
                    normalized_email,
                    pw_hash,
                    (license_id or "").strip() or None,
                    (specialty or "").strip() or None,
                    (hospital or "").strip() or None,
                    clean_status,
                    reviewed_at,
                    now,
                ),
            )

        if clean_status == "pending":
            ClinicalRepository.record_audit_log(
                action="CLINICIAN_SIGNUP_PENDING",
                entity_type="clinician",
                entity_id=normalized_email,
                details={"name": clean_name, "specialty": (specialty or "").strip()},
            )

        return {
            "name": clean_name,
            "email": normalized_email,
            "licenseId": (license_id or "").strip(),
            "specialty": (specialty or "").strip(),
            "hospital": (hospital or "").strip(),
            "approval_status": clean_status,
            "reviewed_at": reviewed_at,
        }

    @staticmethod
    def authenticate_clinician(email: str, password: str) -> Optional[Dict[str, Any]]:
        """Verify clinician credentials and enforce admin approval status."""
        normalized_email = email.strip().lower()
        if not normalized_email or not password:
            return None

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM clinicians WHERE email = ?", (normalized_email,))
            row = cursor.fetchone()
            if row is None:
                return None
            record = dict(row)

        if not _verify_password(password, record["password_hash"]):
            return None

        approval_status = (record.get("approval_status") or "pending").strip().lower()
        if approval_status == "pending":
            ClinicalRepository.record_audit_log(
                action="CLINICIAN_LOGIN_BLOCKED_PENDING",
                entity_type="clinician",
                entity_id=record["email"],
                details={"name": record["name"]},
            )
            raise PermissionError(
                "Your registration is awaiting admin approval in Internal Admin before signing in."
            )
        if approval_status == "rejected":
            ClinicalRepository.record_audit_log(
                action="CLINICIAN_LOGIN_BLOCKED_REJECTED",
                entity_type="clinician",
                entity_id=record["email"],
                details={"name": record["name"]},
            )
            raise PermissionError(
                "Your clinician registration was declined by an administrator."
            )

        ClinicalRepository.record_audit_log(
            action="CLINICIAN_LOGIN",
            entity_type="clinician",
            entity_id=record["email"],
            details={"name": record["name"]},
        )

        return {
            "name": record["name"],
            "email": record["email"],
            "licenseId": record.get("license_id") or "",
            "specialty": record.get("specialty") or "",
            "hospital": record.get("hospital") or "",
            "approval_status": approval_status,
        }

    @staticmethod
    def record_audit_log(
        action: str,
        entity_type: str,
        entity_id: str,
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Append an administrative or security audit event into audit_logs."""
        now = _current_timestamp()
        serialized = json.dumps(details) if details is not None else None
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO audit_logs (action, entity_type, entity_id, details, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (action, entity_type, entity_id, serialized, now),
            )

    @staticmethod
    def list_clinicians(
        limit: int = 100,
        offset: int = 0,
        approval_status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Return registered clinician accounts without exposing password hashes."""
        query = """
            SELECT id, name, email, license_id, specialty, hospital,
                   approval_status, reviewed_at, created_at
            FROM clinicians
            WHERE 1=1
        """
        params: List[Any] = []
        if approval_status:
            query += " AND LOWER(approval_status) = ?"
            params.append(approval_status.strip().lower())
        query += """
            ORDER BY
                CASE WHEN LOWER(approval_status) = 'pending' THEN 0
                     WHEN LOWER(approval_status) = 'approved' THEN 1
                     ELSE 2 END,
                id DESC
            LIMIT ? OFFSET ?
        """
        params.extend([limit, offset])

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(query, tuple(params))
            return [
                {
                    "id": row["id"],
                    "name": row["name"],
                    "email": row["email"],
                    "license_id": row["license_id"] or "",
                    "specialty": row["specialty"] or "",
                    "hospital": row["hospital"] or "",
                    "approval_status": (row["approval_status"] or "pending").lower(),
                    "reviewed_at": row["reviewed_at"],
                    "created_at": row["created_at"],
                }
                for row in cursor.fetchall()
            ]

    @staticmethod
    def update_clinician_approval(
        clinician_id: int,
        approval_status: str,
    ) -> Optional[Dict[str, Any]]:
        """Approve, reject, or reset a clinician account's approval status."""
        clean_status = approval_status.strip().lower()
        if clean_status not in {"approved", "rejected", "pending"}:
            raise ValueError("Invalid approval status.")

        reviewed_at = _current_timestamp() if clean_status != "pending" else None
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT id, name, email, license_id, specialty, hospital, created_at
                FROM clinicians
                WHERE id = ?
                """,
                (clinician_id,),
            )
            row = cursor.fetchone()
            if row is None:
                return None

            conn.execute(
                """
                UPDATE clinicians
                SET approval_status = ?, reviewed_at = ?
                WHERE id = ?
                """,
                (clean_status, reviewed_at, clinician_id),
            )
            record = dict(row)

        action_map = {
            "approved": "ADMIN_CLINICIAN_APPROVED",
            "rejected": "ADMIN_CLINICIAN_REJECTED",
            "pending": "ADMIN_CLINICIAN_RESET_PENDING",
        }
        ClinicalRepository.record_audit_log(
            action=action_map[clean_status],
            entity_type="clinician",
            entity_id=record["email"],
            details={"id": record["id"], "name": record["name"], "status": clean_status},
        )
        return {
            "id": record["id"],
            "name": record["name"],
            "email": record["email"],
            "license_id": record.get("license_id") or "",
            "specialty": record.get("specialty") or "",
            "hospital": record.get("hospital") or "",
            "approval_status": clean_status,
            "reviewed_at": reviewed_at,
            "created_at": record["created_at"],
        }

    @staticmethod
    def delete_clinician(clinician_id: int) -> Optional[Dict[str, Any]]:
        """Remove a clinician account by primary key ID and log the action."""
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, name, email FROM clinicians WHERE id = ?",
                (clinician_id,),
            )
            row = cursor.fetchone()
            if row is None:
                return None
            deleted = dict(row)
            conn.execute("DELETE FROM clinicians WHERE id = ?", (clinician_id,))

        ClinicalRepository.record_audit_log(
            action="ADMIN_CLINICIAN_DELETED",
            entity_type="clinician",
            entity_id=deleted["email"],
            details={"id": deleted["id"], "name": deleted["name"]},
        )
        return deleted

    @staticmethod
    def list_audit_logs(
        limit: int = 100,
        offset: int = 0,
        action: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Query persisted audit trail entries ordered from newest to oldest."""
        query = "SELECT id, action, entity_type, entity_id, details, created_at FROM audit_logs WHERE 1=1"
        params: List[Any] = []
        if action:
            query += " AND action = ?"
            params.append(action)
        query += " ORDER BY id DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(query, tuple(params))
            entries = []
            for row in cursor.fetchall():
                item = dict(row)
                if item.get("details"):
                    try:
                        item["details"] = json.loads(item["details"])
                    except Exception:
                        pass
                entries.append(item)
            return entries

    @staticmethod
    def get_system_overview() -> Dict[str, Any]:
        """Collect live table counts, risk distribution, and DB connectivity metrics."""
        db_backend, db_status = check_database_health()
        tables = (
            "patients",
            "clinicians",
            "assessments",
            "comprehensive_assessments",
            "audit_logs",
        )
        counts: Dict[str, int] = {}
        risk_distribution: Dict[str, int] = {"high": 0, "moderate": 0, "low": 0}

        with get_db() as conn:
            for tbl in tables:
                row = conn.execute(f"SELECT COUNT(*) AS cnt FROM {tbl}").fetchone()
                counts[tbl] = int(row["cnt"]) if row else 0

            pending_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM clinicians WHERE LOWER(approval_status) = 'pending'"
            ).fetchone()
            counts["pending_approvals"] = int(pending_row["cnt"]) if pending_row else 0

            tier_rows = conn.execute(
                "SELECT LOWER(risk_tier) AS tier, COUNT(*) AS cnt FROM assessments GROUP BY LOWER(risk_tier)"
            ).fetchall()
            for r in tier_rows:
                tier_key = (r["tier"] or "").strip()
                if tier_key in risk_distribution:
                    risk_distribution[tier_key] = int(r["cnt"])

        return {
            "database_backend": db_backend,
            "database_status": db_status,
            "counts": counts,
            "risk_distribution": risk_distribution,
        }

clinical_repository = ClinicalRepository()
