"""FastAPI REST routes for chronic disease prediction, agentic decision support, and history persistence."""

import hashlib
import hmac
import math
import time
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from backend.api.schemas import (
    DiabetesInput,
    HeartDiseaseInput,
    ComprehensiveAssessmentInput,
    PredictionOutput,
    DecisionSupportOutput,
    DiseaseDecisionPair,
    ComprehensiveResponse,
    HealthResponse,
    PatientCreate,
    PatientResponse,
    AssessmentHistoryResponse,
    ExplainabilitySummary,
    ThresholdSimulationResponse,
    ThresholdSimulationItem,
    ClinicianSignupInput,
    ClinicianLoginInput,
    AdminPasscodeInput,
    ClinicianApprovalInput,
)
from backend.services.diabetes_service import (
    diabetes_service,
    DIABETES_FEATURE_METADATA,
    DIABETES_FEATURE_NAMES,
)
from backend.services.heart_disease_service import (
    heart_disease_service,
    CAD_FEATURE_METADATA,
    CAD_FEATURE_NAMES,
)
from backend.agents.decision_agent import decision_agent
from backend.db.database import check_database_health
from backend.db.repository import clinical_repository
from backend.core import config as app_config
from backend.core.logging import logger

router = APIRouter(prefix="/api/v1", tags=["Chronic Disease System"])


def _age_to_cdc_bracket(age_years: float) -> int:
    """Convert exact age in years to CDC BRFSS 1-13 age bracket."""
    if age_years < 25:
        return 1
    if age_years <= 29:
        return 2
    if age_years <= 34:
        return 3
    if age_years <= 39:
        return 4
    if age_years <= 44:
        return 5
    if age_years <= 49:
        return 6
    if age_years <= 54:
        return 7
    if age_years <= 59:
        return 8
    if age_years <= 64:
        return 9
    if age_years <= 69:
        return 10
    if age_years <= 74:
        return 11
    if age_years <= 79:
        return 12
    return 13


def _prepare_and_predict_diabetes(
    raw_data: Dict[str, Any],
    threshold: float,
    cad_context: Optional[Dict[str, Any]] = None,
) -> tuple[Dict[str, Any], Dict[str, Any], Dict[str, Any]]:
    """
    Support both 21-feature CDC BRFSS payloads and Section A+B (Pima 8-feature) clinical panels.
    Returns (prediction_dict, agent_feature_context, persisted_input_features).
    """
    persisted = {k: v for k, v in raw_data.items() if v is not None}
    model_input = dict(raw_data)

    raw_age = model_input.pop("raw_age", None)
    family_history = model_input.pop("family_history", None)
    smoking_history = model_input.pop("smoking_history", None)
    pregnancies = model_input.pop("Pregnancies", None)
    glucose = model_input.pop("Glucose", None)
    diastolic_bp = model_input.pop("BloodPressure", None)
    skin_thickness = model_input.pop("SkinThickness", None)
    insulin = model_input.pop("Insulin", None)
    dpf = model_input.pop("DiabetesPedigreeFunction", None)

    effective_age = (
        float(raw_age)
        if raw_age is not None
        else (
            float(cad_context["age"])
            if cad_context and cad_context.get("age") is not None
            else None
        )
    )

    if model_input.get("Age") is None:
        model_input["Age"] = _age_to_cdc_bracket(effective_age if effective_age is not None else 45.0)
    if model_input.get("Sex") is None:
        model_input["Sex"] = int(cad_context["sex"]) if cad_context and cad_context.get("sex") is not None else 0
    if model_input.get("Smoker") is None:
        model_input["Smoker"] = 1 if str(smoking_history or "").strip().lower() == "yes" else 0
    if model_input.get("HighBP") is None:
        bp_high = (diastolic_bp is not None and float(diastolic_bp) >= 85.0) or (
            cad_context is not None and float(cad_context.get("trestbps") or 0.0) >= 130.0
        )
        model_input["HighBP"] = 1 if bp_high else 0
    if model_input.get("HighChol") is None:
        chol_high = cad_context is not None and float(cad_context.get("chol") or 0.0) >= 200.0
        model_input["HighChol"] = 1 if chol_high else 0
    if model_input.get("PhysActivity") is None:
        model_input["PhysActivity"] = 0 if float(model_input.get("BMI") or 25.0) >= 30.0 else 1

    # Remove any lingering None values so CDC defaults remain clean if omitted
    clean_model_input = {k: v for k, v in model_input.items() if v is not None}
    prediction = diabetes_service.predict(clean_model_input, threshold=threshold)

    if glucose is not None:
        glu_val = float(glucose)
        bmi_val = float(clean_model_input["BMI"])
        dpf_val = float(dpf) if dpf is not None else 0.45
        age_val = effective_age if effective_age is not None else float(min(85, max(21, 17 + int(clean_model_input["Age"]) * 5)))
        ins_val = float(insulin) if insulin is not None else 0.0
        bp_val = float(diastolic_bp) if diastolic_bp is not None else 0.0
        preg_val = float(pregnancies) if pregnancies is not None else 0.0
        skin_val = float(skin_thickness) if skin_thickness is not None else 0.0
        fam_yes = str(family_history or "").strip().lower() == "yes"
        smk_yes = clean_model_input["Smoker"] == 1

        pima_contribs = [
            ("Glucose", "Glucose Level", glu_val, 0.036, (glu_val - 115.0) * 0.036, "lab", "mg/dL"),
            ("BMI", "Body Mass Index (BMI)", bmi_val, 0.085, (bmi_val - 29.0) * 0.085, "vital", "kg/m²"),
            ("DiabetesPedigreeFunction", "Diabetes Pedigree Function", dpf_val, 0.95, (dpf_val - 0.45) * 0.95, "history", ""),
            ("Age", "Age", age_val, 0.025, (age_val - 38.0) * 0.025, "demographic", "yrs"),
        ]
        if insulin is not None:
            ins_imp = ((ins_val - 120.0) * 0.0025) if ins_val > 0 else 0.0
            pima_contribs.append(("Insulin", "Serum Insulin", ins_val, 0.0025, ins_imp, "lab", "µU/mL"))
        if diastolic_bp is not None:
            bp_imp = ((bp_val - 76.0) * 0.014) if bp_val > 0 else 0.0
            pima_contribs.append(("BloodPressure", "Blood Pressure", bp_val, 0.014, bp_imp, "vital", "mmHg"))
        if pregnancies is not None:
            pima_contribs.append(("Pregnancies", "Pregnancies", preg_val, 0.075, (preg_val - 2.0) * 0.075, "history", ""))
        if skin_thickness is not None:
            skin_imp = ((skin_val - 23.0) * 0.008) if skin_val > 0 else 0.0
            pima_contribs.append(("SkinThickness", "Skin Thickness", skin_val, 0.008, skin_imp, "vital", "mm"))
        if family_history is not None:
            pima_contribs.append(("family_history", "Family History", 1.0 if fam_yes else 0.0, 0.35, 0.35 if fam_yes else -0.10, "history", "Yes/No"))
        if smoking_history is not None:
            pima_contribs.append(("smoking_history", "Smoking History", 1.0 if smk_yes else 0.0, 0.18, 0.18 if smk_yes else -0.05, "lifestyle", "Yes/No"))

        pima_logit = -0.35 + sum(item[4] for item in pima_contribs)
        pima_prob = 1.0 / (1.0 + math.exp(-max(-12.0, min(12.0, pima_logit))))
        blended_prob = round(0.75 * pima_prob + 0.25 * float(prediction["probability"]), 4)

        if blended_prob < 0.30:
            risk_tier, risk_color = "Low", "#16A34A"
        elif blended_prob < 0.60:
            risk_tier, risk_color = "Moderate", "#D97706"
        else:
            risk_tier, risk_color = "High", "#DC2626"

        contribs_formatted = [
            {
                "feature": feat,
                "label": label,
                "value": round(val, 2),
                "coefficient": round(coef, 4),
                "scaled_value": round(val, 2),
                "impact": round(impact, 4),
                "direction": "increases_risk" if impact > 0 else "decreases_risk",
                "category": cat,
                "unit": unit,
            }
            for feat, label, val, coef, impact, cat, unit in pima_contribs
        ]
        contribs_formatted.sort(key=lambda item: abs(item["impact"]), reverse=True)

        prediction["probability"] = blended_prob
        prediction["percentage"] = round(blended_prob * 100.0, 2)
        prediction["prediction"] = 1 if blended_prob >= threshold else 0
        prediction["threshold"] = threshold
        prediction["risk_tier"] = risk_tier
        prediction["risk_color"] = risk_color
        prediction["feature_contributions"] = contribs_formatted
        prediction["top_risk_factors"] = [c for c in contribs_formatted if c["impact"] > 0][:5]
        prediction["top_protective_factors"] = [c for c in contribs_formatted if c["impact"] < 0][:5]
        prediction["clinical_target_note"] = (
            "Integrated Pima Clinical Biomarker Panel + CDC Cardiometabolic Risk Calibration"
        )

    agent_context = {**clean_model_input, **persisted}
    return prediction, agent_context, persisted


@router.get("/health", response_model=HealthResponse)
def health_check():
    """Health check endpoint indicating model loading status and database connectivity."""
    _, db_status = check_database_health()
    return {
        "status": "healthy" if db_status.startswith("connected") else "degraded",
        "diabetes_model": "Logistic Regression (StandardScaler, class_weight='balanced')",
        "heart_disease_model": "Logistic Regression (SimpleImputer, StandardScaler)",
        "database_status": db_status,
        "version": "1.0.0",
    }


@router.get("/metadata/features")
def get_features_metadata():
    """Return dictionary of feature metadata and categories for dynamic frontend forms."""
    return {
        "diabetes": DIABETES_FEATURE_METADATA,
        "heart_disease": CAD_FEATURE_METADATA,
    }


@router.post("/auth/signup", status_code=status.HTTP_201_CREATED)
def auth_signup(payload: ClinicianSignupInput):
    """Register a new clinician account as pending until approved in /internal-admin."""
    try:
        doctor = clinical_repository.register_clinician(
            name=payload.name,
            email=payload.email,
            password=payload.password,
            license_id=payload.license_id,
            specialty=payload.specialty,
            hospital=payload.hospital,
            approval_status="pending",
        )
        return {
            "status": "pending_approval",
            "approval_status": doctor["approval_status"],
            "email": doctor["email"],
            "role": "clinician",
            "doctor": doctor,
            "message": "Registration submitted and pending internal admin approval.",
        }
    except ValueError as val_err:
        msg = str(val_err)
        code = (
            status.HTTP_409_CONFLICT
            if ("already exists" in msg.lower() or "already registered" in msg.lower() or "declined" in msg.lower())
            else status.HTTP_400_BAD_REQUEST
        )
        raise HTTPException(status_code=code, detail=msg)


@router.post("/auth/login")
def auth_login(payload: ClinicianLoginInput):
    """Authenticate an approved clinician using email and password."""
    try:
        doctor = clinical_repository.authenticate_clinician(
            email=payload.email,
            password=payload.password,
        )
    except PermissionError as perm_err:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(perm_err),
        )

    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return {
        "status": "authenticated",
        "email": doctor["email"],
        "role": "clinician",
        "doctor": doctor,
        "message": "Physician credentials verified.",
    }


# ------------------------------------------------------------------------------
# Prediction & Decision Support Endpoints (with Automatic Persistence)
# ------------------------------------------------------------------------------

@router.post("/predict/diabetes", response_model=PredictionOutput)
def predict_diabetes(payload: DiabetesInput):
    """Predict diabetes / prediabetes probability, tier, and local feature contributions."""
    try:
        data = payload.model_dump()
        patient_id = data.pop("patient_id", "PT-DEFAULT") or "PT-DEFAULT"
        _ = data.pop("patient_name", None)
        threshold = data.pop("threshold", 0.50)

        result, _, persisted = _prepare_and_predict_diabetes(data, threshold=threshold)

        # Persist prediction
        assessment_id = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Diabetes / Prediabetes",
            prediction_data=result,
            input_features=persisted,
        )
        result["assessment_id"] = assessment_id
        result["patient_id"] = patient_id
        return result
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error(f"Diabetes prediction error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Diabetes prediction failure: {str(exc)}",
        )


@router.post("/decision-support/diabetes", response_model=DiseaseDecisionPair)
def diabetes_decision_support(payload: DiabetesInput):
    """Full diabetes evaluation: risk prediction combined with agentic clinical decision support."""
    try:
        data = payload.model_dump()
        patient_id = data.pop("patient_id", "PT-DEFAULT") or "PT-DEFAULT"
        patient_name = data.pop("patient_name", None)
        raw_age = data.get("raw_age")
        threshold = data.pop("threshold", 0.50)

        patient_age = (
            float(raw_age)
            if raw_age is not None
            else float(min(85, max(21, 17 + int(data.get("Age") or 6) * 5)))
        )

        # Ensure patient demographic record exists in SQLite
        clinical_repository.ensure_patient(
            patient_id=patient_id,
            age=patient_age,
            sex=int(data.get("Sex") if data.get("Sex") is not None else 0),
            name=patient_name,
        )

        prediction, agent_context, persisted = _prepare_and_predict_diabetes(
            data, threshold=threshold
        )
        decision_support = decision_agent.evaluate_diabetes_case(prediction, agent_context)

        # Persist full clinical decision assessment
        assessment_id = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Diabetes",
            prediction_data=prediction,
            decision_data=decision_support,
            input_features=persisted,
        )
        prediction["assessment_id"] = assessment_id
        prediction["patient_id"] = patient_id
        prediction["patient_name"] = patient_name

        return {
            "prediction": prediction,
            "decision_support": decision_support,
        }
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error(f"Diabetes decision support error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Diabetes decision support failure: {str(exc)}",
        )


@router.post("/predict/heart-disease", response_model=PredictionOutput)
def predict_heart_disease(payload: HeartDiseaseInput):
    """Predict coronary artery disease probability, tier, and local feature attributions."""
    try:
        data = payload.model_dump()
        patient_id = data.pop("patient_id", "PT-DEFAULT") or "PT-DEFAULT"
        threshold = data.pop("threshold", 0.50)

        result = heart_disease_service.predict(data, threshold=threshold)

        # Persist prediction
        assessment_id = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Coronary Heart Disease",
            prediction_data=result,
            input_features=data,
        )
        result["assessment_id"] = assessment_id
        result["patient_id"] = patient_id
        return result
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error(f"Heart disease prediction error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Heart disease prediction failure: {str(exc)}",
        )


@router.post("/decision-support/heart-disease", response_model=DiseaseDecisionPair)
def heart_disease_decision_support(payload: HeartDiseaseInput):
    """Full heart disease evaluation: risk prediction combined with agentic clinical decision support."""
    try:
        data = payload.model_dump()
        patient_id = data.pop("patient_id", "PT-DEFAULT") or "PT-DEFAULT"
        patient_name = data.pop("patient_name", None)
        threshold = data.pop("threshold", 0.50)

        # Ensure patient demographic record exists in SQLite
        clinical_repository.ensure_patient(
            patient_id=patient_id,
            age=float(data.get("age") or 54.0),
            sex=int(data.get("sex") or 1),
            name=patient_name,
        )

        prediction = heart_disease_service.predict(data, threshold=threshold)
        decision_support = decision_agent.evaluate_heart_disease_case(prediction, data)

        # Persist assessment
        assessment_id = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Coronary Heart Disease",
            prediction_data=prediction,
            decision_data=decision_support,
            input_features=data,
        )
        prediction["assessment_id"] = assessment_id
        prediction["patient_id"] = patient_id
        prediction["patient_name"] = patient_name

        return {
            "prediction": prediction,
            "decision_support": decision_support,
        }
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error(f"Heart disease decision support error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Heart disease decision support failure: {str(exc)}",
        )


@router.post("/decision-support/comprehensive", response_model=ComprehensiveResponse)
def comprehensive_decision_support(payload: ComprehensiveAssessmentInput):
    """
    Holistic cardiometabolic decision support evaluating both diabetes
    and coronary artery disease synergistically for a single patient profile.
    """
    try:
        patient_id = payload.patient_id or "PT-1001"
        patient_name = getattr(payload, "patient_name", None)

        # Ensure patient demographic record exists in SQLite
        clinical_repository.ensure_patient(
            patient_id=patient_id,
            age=float(payload.heart_disease_data.age or getattr(payload.diabetes_data, "raw_age", None) or 45.0),
            sex=int(
                payload.heart_disease_data.sex
                if payload.heart_disease_data.sex is not None
                else (payload.diabetes_data.Sex if payload.diabetes_data.Sex is not None else 0)
            ),
            name=patient_name,
        )

        cad_data = payload.heart_disease_data.model_dump()
        cad_thresh = cad_data.pop("threshold", 0.50)
        _ = cad_data.pop("patient_id", None)
        _ = cad_data.pop("patient_name", None)

        dia_data = payload.diabetes_data.model_dump()
        dia_thresh = dia_data.pop("threshold", 0.50)
        _ = dia_data.pop("patient_id", None)
        _ = dia_data.pop("patient_name", None)
        dia_prediction, dia_agent_context, dia_persisted = _prepare_and_predict_diabetes(
            dia_data, threshold=dia_thresh, cad_context=cad_data
        )
        dia_decision = decision_agent.evaluate_diabetes_case(dia_prediction, dia_agent_context)

        dia_aid = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Diabetes",
            prediction_data=dia_prediction,
            decision_data=dia_decision,
            input_features=dia_persisted,
        )
        dia_prediction["assessment_id"] = dia_aid
        dia_prediction["patient_id"] = patient_id

        cad_prediction = heart_disease_service.predict(cad_data, threshold=cad_thresh)
        cad_decision = decision_agent.evaluate_heart_disease_case(cad_prediction, cad_data)

        cad_aid = clinical_repository.save_assessment(
            patient_id=patient_id,
            condition="Coronary Heart Disease",
            prediction_data=cad_prediction,
            decision_data=cad_decision,
            input_features=cad_data,
        )
        cad_prediction["assessment_id"] = cad_aid
        cad_prediction["patient_id"] = patient_id

        holistic = decision_agent.evaluate_comprehensive_case(
            dia_prediction, cad_prediction, {"diabetes": dia_agent_context, "heart_disease": cad_data}
        )

        comp_id = clinical_repository.save_comprehensive_assessment(
            patient_id=patient_id,
            overall_urgency=holistic["overall_urgency"],
            dia_assessment_id=dia_aid,
            cad_assessment_id=cad_aid,
            synergy_alerts=holistic["cardiometabolic_synergy_alerts"],
            integrated_plan=holistic["integrated_management_plan"],
            reasoning_trace=holistic["reasoning_trace"],
        )

        return {
            "comprehensive_id": comp_id,
            "patient_id": patient_id,
            "patient_name": patient_name,
            "overall_urgency": holistic["overall_urgency"],
            "diabetes_assessment": {
                "prediction": dia_prediction,
                "decision_support": dia_decision,
            },
            "heart_disease_assessment": {
                "prediction": cad_prediction,
                "decision_support": cad_decision,
            },
            "cardiometabolic_synergy_alerts": holistic["cardiometabolic_synergy_alerts"],
            "integrated_management_plan": holistic["integrated_management_plan"],
            "reasoning_trace": holistic["reasoning_trace"],
        }
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error(f"Comprehensive evaluation error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Comprehensive evaluation failure: {str(exc)}",
        )


# ------------------------------------------------------------------------------
# Patient Management Endpoints
# ------------------------------------------------------------------------------

@router.post("/patients", response_model=PatientResponse)
def register_or_update_patient(payload: PatientCreate):
    """Register a new patient or update demographic details."""
    try:
        patient = clinical_repository.ensure_patient(
            patient_id=payload.patient_id,
            age=payload.age,
            sex=payload.sex,
            name=payload.name,
        )
        return patient
    except Exception as exc:
        logger.error(f"Patient registration error: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Patient persistence failure: {str(exc)}",
        )


@router.get("/patients/{patient_id}", response_model=PatientResponse)
def get_patient_profile(patient_id: str):
    """Retrieve patient record by ID."""
    patient = clinical_repository.get_patient(patient_id)
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient '{patient_id}' not found.",
        )
    return patient


@router.get("/patients", response_model=List[PatientResponse])
def list_patients(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0)):
    """List registered patients with pagination."""
    return clinical_repository.list_patients(limit=limit, offset=offset)


# ------------------------------------------------------------------------------
# Clinical History & Assessment Retrieval Endpoints
# ------------------------------------------------------------------------------

@router.get("/history/assessments", response_model=AssessmentHistoryResponse)
def list_assessment_history(
    patient_id: Optional[str] = Query(None, description="Filter by patient ID"),
    condition: Optional[str] = Query(None, description="Filter by condition (Diabetes or Coronary Heart Disease)"),
    risk_tier: Optional[str] = Query(None, description="Filter by risk tier (Low, Moderate, High)"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    """Query past clinical assessments with optional filters and pagination."""
    items = clinical_repository.list_assessments(
        patient_id=patient_id,
        condition=condition,
        risk_tier=risk_tier,
        limit=limit,
        offset=offset,
    )
    return {
        "total": len(items),
        "items": items,
    }


@router.get("/history/assessments/{assessment_id}")
def get_assessment_details(assessment_id: str):
    """Retrieve full details of an assessment by unique assessment_id."""
    record = clinical_repository.get_assessment(assessment_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Assessment '{assessment_id}' not found.",
        )
    return record


@router.get("/history/comprehensive/{comprehensive_id}")
def get_comprehensive_assessment_details(comprehensive_id: str):
    """Retrieve full details of a multi-condition comprehensive assessment."""
    record = clinical_repository.get_comprehensive_assessment(comprehensive_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Comprehensive assessment '{comprehensive_id}' not found.",
        )
    return record


# ------------------------------------------------------------------------------
# Model Explainability & Threshold Simulation
# ------------------------------------------------------------------------------

@router.get("/explainability/summary", response_model=List[ExplainabilitySummary])
def get_global_explainability():
    """Return model explainability summaries and top influential population features."""
    # Diabetes top coefficients
    dia_coefs = diabetes_service._classifier.coef_[0]
    dia_features = [
        {
            "feature": name,
            "label": DIABETES_FEATURE_METADATA.get(name, {}).get("label", name),
            "coefficient": round(float(dia_coefs[i]), 4),
            "impact_direction": "Risk Increasing" if dia_coefs[i] > 0 else "Protective",
        }
        for i, name in enumerate(DIABETES_FEATURE_NAMES)
    ]
    dia_features.sort(key=lambda x: abs(x["coefficient"]), reverse=True)

    # CAD top coefficients
    cad_coefs = heart_disease_service._classifier.coef_[0]
    cad_features = [
        {
            "feature": name,
            "label": CAD_FEATURE_METADATA.get(name, {}).get("label", name),
            "coefficient": round(float(cad_coefs[i]), 4),
            "impact_direction": "Risk Increasing" if cad_coefs[i] > 0 else "Protective",
        }
        for i, name in enumerate(CAD_FEATURE_NAMES)
    ]
    cad_features.sort(key=lambda x: abs(x["coefficient"]), reverse=True)

    return [
        {
            "condition": "Diabetes / Prediabetes",
            "model_name": "Logistic Regression (StandardScaler, class_weight='balanced')",
            "feature_count": len(DIABETES_FEATURE_NAMES),
            "top_influential_features": dia_features[:10],
            "clinical_context": (
                "Standardized logistic regression coefficients representing odds ratio changes. "
                "Target indicates diabetes/prediabetes versus no diabetes."
            ),
        },
        {
            "condition": "Coronary Heart Disease",
            "model_name": "Logistic Regression (SimpleImputer, StandardScaler)",
            "feature_count": len(CAD_FEATURE_NAMES),
            "top_influential_features": cad_features[:10],
            "clinical_context": (
                "Standardized coefficients on Cleveland CAD cohort identifying ST changes (oldpeak), "
                "fluoroscopy vessel calcification (ca), and exercise angina as primary risk indicators."
            ),
        },
    ]


@router.post("/simulate/threshold", response_model=ThresholdSimulationResponse)
def simulate_thresholds(
    probability: float = Query(..., ge=0.0, le=1.0, description="Calculated probability"),
    condition: str = Query("Diabetes", description="Condition name"),
    current_threshold: float = Query(0.50, ge=0.05, le=0.95),
):
    """
    Simulate the effect of varying classification thresholds on patient risk classification.
    Allows clinicians to analyze trade-offs between screening sensitivity and specificity.
    """
    test_thresholds = [0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80]
    simulations = []
    for t in test_thresholds:
        sim_pred = int(probability >= t)
        simulations.append(
            ThresholdSimulationItem(
                threshold=t,
                simulated_prediction=sim_pred,
                classification_label="Disease Indicated" if sim_pred == 1 else "No Disease Indicated",
            )
        )

    return {
        "condition": condition,
        "patient_id": "SIMULATION",
        "calculated_probability": probability,
        "current_threshold": current_threshold,
        "current_prediction": int(probability >= current_threshold),
        "simulations": simulations,
    }


# ------------------------------------------------------------------------------
# Internal Admin Console Endpoints (Protected by ADMIN_PASSCODE in .env)
# ------------------------------------------------------------------------------

def _admin_secret() -> str:
    secret = (app_config.ADMIN_PASSCODE or "").strip()
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ADMIN_PASSCODE is not configured in .env.",
        )
    return secret


def _issue_admin_token(ttl_seconds: int = 8 * 3600) -> tuple[str, str]:
    secret = _admin_secret()
    expires_ts = int(time.time()) + ttl_seconds
    sig = hmac.new(
        secret.encode("utf-8"),
        str(expires_ts).encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    expires_iso = datetime.fromtimestamp(expires_ts, tz=timezone.utc).isoformat()
    return f"{expires_ts}.{sig}", expires_iso


def _verify_admin_token(token: str) -> bool:
    secret = _admin_secret()
    try:
        exp_str, sig = token.strip().split(".", 1)
        expires_ts = int(exp_str)
    except Exception:
        return False
    if expires_ts < int(time.time()):
        return False
    expected = hmac.new(
        secret.encode("utf-8"),
        exp_str.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(sig, expected)


def _require_internal_admin(
    x_admin_token: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
) -> None:
    token = (x_admin_token or "").strip()
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not token or not _verify_admin_token(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired internal admin session.",
        )


@router.post("/internal-admin/verify")
def verify_internal_admin_passcode(payload: AdminPasscodeInput):
    """Validate the .env ADMIN_PASSCODE and issue a scoped admin session token."""
    secret = _admin_secret()
    if not hmac.compare_digest(payload.passcode.strip(), secret):
        clinical_repository.record_audit_log(
            action="ADMIN_LOGIN_FAILED",
            entity_type="internal_admin",
            entity_id="passcode_gate",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal admin passcode.",
        )

    token, expires_at = _issue_admin_token()
    clinical_repository.record_audit_log(
        action="ADMIN_LOGIN",
        entity_type="internal_admin",
        entity_id="session",
        details={"expires_at": expires_at},
    )
    return {
        "authenticated": True,
        "token": token,
        "expires_at": expires_at,
    }


@router.get("/internal-admin/overview", dependencies=[Depends(_require_internal_admin)])
def internal_admin_overview():
    """Return live PostgreSQL counts, ML model metadata, and latest audit logs."""
    overview = clinical_repository.get_system_overview()
    recent_logs = clinical_repository.list_audit_logs(limit=12)
    return {
        "health": {
            "status": "healthy"
            if overview["database_status"].startswith("connected")
            else "degraded",
            "database_backend": overview["database_backend"],
            "database_status": overview["database_status"],
            "version": app_config.PROJECT_VERSION,
            "diabetes_model": "Logistic Regression (StandardScaler, class_weight='balanced')",
            "heart_disease_model": "Logistic Regression (SimpleImputer, StandardScaler)",
            "admin_passcode_configured": bool((app_config.ADMIN_PASSCODE or "").strip()),
            "server_time": datetime.now(timezone.utc).isoformat(),
        },
        "counts": overview["counts"],
        "risk_distribution": overview["risk_distribution"],
        "recent_audit_logs": recent_logs,
    }


@router.get("/internal-admin/clinicians", dependencies=[Depends(_require_internal_admin)])
def internal_admin_list_clinicians(
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    approval_status: Optional[str] = Query(None, description="Filter by pending, approved, or rejected"),
):
    """List registered clinician accounts from the database (without password hashes)."""
    items = clinical_repository.list_clinicians(
        limit=limit,
        offset=offset,
        approval_status=approval_status,
    )
    return {
        "total": len(items),
        "items": items,
    }


@router.post(
    "/internal-admin/clinicians",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(_require_internal_admin)],
)
def internal_admin_create_clinician(payload: ClinicianSignupInput):
    """Provision a pre-approved clinician account from the internal admin console."""
    try:
        doctor = clinical_repository.register_clinician(
            name=payload.name,
            email=payload.email,
            password=payload.password,
            license_id=payload.license_id,
            specialty=payload.specialty,
            hospital=payload.hospital,
            approval_status="approved",
        )
        clinical_repository.record_audit_log(
            action="ADMIN_CLINICIAN_CREATED",
            entity_type="clinician",
            entity_id=doctor["email"],
            details={"name": doctor["name"]},
        )
        return {
            "status": "created",
            "doctor": doctor,
        }
    except ValueError as val_err:
        msg = str(val_err)
        code = (
            status.HTTP_409_CONFLICT
            if ("already exists" in msg.lower() or "already registered" in msg.lower() or "declined" in msg.lower())
            else status.HTTP_400_BAD_REQUEST
        )
        raise HTTPException(status_code=code, detail=msg)


@router.patch(
    "/internal-admin/clinicians/{clinician_id}/approval",
    dependencies=[Depends(_require_internal_admin)],
)
def internal_admin_update_clinician_approval(
    clinician_id: int,
    payload: ClinicianApprovalInput,
):
    """Approve or reject a pending clinician account registration."""
    updated = clinical_repository.update_clinician_approval(
        clinician_id=clinician_id,
        approval_status=payload.approval_status,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinician {clinician_id} not found.",
        )
    return {
        "status": "updated",
        "clinician": updated,
    }


@router.delete(
    "/internal-admin/clinicians/{clinician_id}",
    dependencies=[Depends(_require_internal_admin)],
)
def internal_admin_delete_clinician(clinician_id: int):
    """Delete a clinician account by numeric ID."""
    deleted = clinical_repository.delete_clinician(clinician_id)
    if deleted is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Clinician {clinician_id} not found.",
        )
    return {
        "status": "deleted",
        "deleted": deleted,
    }


@router.get("/internal-admin/audit-logs", dependencies=[Depends(_require_internal_admin)])
def internal_admin_list_audit_logs(
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = Query(None, description="Filter by action code"),
):
    """Retrieve structured audit trail records ordered from newest to oldest."""
    items = clinical_repository.list_audit_logs(
        limit=limit,
        offset=offset,
        action=action.strip() if action else None,
    )
    return {
        "total": len(items),
        "items": items,
    }
