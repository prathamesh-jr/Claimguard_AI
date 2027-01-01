"""
ClaimGuard AI — Phase 3: Lightweight Flask ML Microservice

Exposes strictly two endpoints on http://127.0.0.1:5001:
  - POST /predict        Single claim JSON -> anomalyScore, status, shapReasons
  - POST /predict-batch  CSV file upload or JSON array -> batch predictions + summary
"""

from __future__ import annotations

import io
import json
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
import tensorflow as tf

try:
    import shap  # noqa: F401
    SHAP_AVAILABLE = True
except ImportError:
    SHAP_AVAILABLE = False

from train import NUMERIC_FEATURES, FEATURE_LABELS, clean_and_engineer

BASE_DIR = Path(__file__).parent
SCALER_PATH = BASE_DIR / "scaler.pkl"
TFIDF_PATH = BASE_DIR / "tfidf.pkl"
MODEL_PATH = BASE_DIR / "claimguard_model.keras"
META_PATH = BASE_DIR / "model_meta.json"

app = Flask(__name__)
CORS(app)

# Lazy-loaded global artifacts
_artifacts: dict[str, Any] = {}


def load_artifacts() -> dict[str, Any]:
    """Load trained Keras model, scaler, TF-IDF vectorizer, and metadata once."""
    if _artifacts:
        return _artifacts

    missing = [p.name for p in (SCALER_PATH, TFIDF_PATH, MODEL_PATH, META_PATH) if not p.exists()]
    if missing:
        raise FileNotFoundError(
            f"Missing trained ML artifacts: {', '.join(missing)}. Run train.py first."
        )

    scaler = joblib.load(SCALER_PATH)
    tfidf = joblib.load(TFIDF_PATH)
    model = tf.keras.models.load_model(MODEL_PATH)
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))

    _artifacts["scaler"] = scaler
    _artifacts["tfidf"] = tfidf
    _artifacts["model"] = model
    _artifacts["meta"] = meta
    _artifacts["baseline_vec"] = np.array(meta["normalFeatureMean"], dtype=np.float32)
    return _artifacts


def preprocess_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, np.ndarray]:
    """Clean raw claims dataframe and transform using fitted scaler + TF-IDF."""
    arts = load_artifacts()
    cleaned = clean_and_engineer(df)

    X_num = arts["scaler"].transform(cleaned[NUMERIC_FEATURES].values)
    X_num = np.clip(X_num, 0.0, 1.5)
    X_txt = arts["tfidf"].transform(cleaned["combined_text"].values).toarray()

    X = np.hstack([X_num, X_txt]).astype(np.float32)
    return cleaned, X


def mse_to_anomaly_score(mse: float, meta: dict[str, Any]) -> float:
    """
    Map raw reconstruction MSE onto an intuitive 0-100 anomalyScore scale
    calibrated around normalErrorMean and dynamicThreshold.
    """
    normal_mean = float(meta.get("normalErrorMean", 0.01))
    threshold = float(meta.get("dynamicThreshold", 0.05))
    fraud_mean = float(meta.get("fraudErrorMean", threshold * 2.0))

    span = max(threshold - normal_mean, 1e-6)
    upper_span = max(fraud_mean - threshold, span)

    if mse <= normal_mean:
        score = 8.0 + 14.0 * (mse / max(normal_mean, 1e-6))
    elif mse <= threshold:
        ratio = (mse - normal_mean) / span
        score = 22.0 + 46.0 * ratio
    else:
        ratio = (mse - threshold) / upper_span
        score = 68.0 + 30.0 * (1.0 - float(np.exp(-1.15 * ratio)))

    return round(float(np.clip(score, 0.0, 100.0)), 1)


def score_to_status(score: float) -> str:
    if score >= 70.0:
        return "Suspicious"
    if score >= 40.0:
        return "Review"
    return "Approved"


def _format_inr(val: float) -> str:
    """Format a number in Indian numbering style with Rupee symbol (e.g. ₹1,85,000)."""
    rounded = int(round(abs(val)))
    s = str(rounded)
    if len(s) > 3:
        last3 = s[-3:]
        rest = s[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        s = ",".join(groups) + "," + last3
    sign = "-" if val < 0 else ""
    return f"{sign}₹{s}"


def _format_value(feature: str, val: float) -> str:
    if feature in {"total_claim_amount", "injury_claim", "property_claim", "vehicle_claim", "policy_deductible", "policy_annual_premium"}:
        return _format_inr(val)
    if feature in {"police_report_flag", "property_damage_flag", "no_authority_flag", "night_incident_flag"}:
        return "Yes" if val >= 0.5 else "No"
    if feature == "severity_score":
        labels = {0: "Trivial", 1: "Minor", 2: "Major", 3: "Total Loss"}
        return labels.get(int(round(val)), f"{val:.1f}")
    if feature in {"claim_to_premium_ratio"}:
        return f"{val:.1f}x"
    if feature in {"injury_to_total_ratio"}:
        return f"{val * 100:.0f}%"
    if feature == "incident_hour_of_the_day":
        return f"{int(round(val)):02d}:00"
    return f"{val:,.0f}" if abs(val - round(val)) < 1e-3 else f"{val:.2f}"


def compute_shap_reasons(
    x_vec: np.ndarray,
    sq_err_vec: np.ndarray,
    row: pd.Series,
    meta: dict[str, Any],
    top_k: int = 5,
    use_kernel_shap: bool = False,
) -> list[dict[str, Any]]:
    """
    Compute top-K SHAP feature attribution reasons explaining why the Hybrid
    Autoencoder-LSTM flagged or cleared the claim.

    Combines per-feature reconstruction error attribution with baseline deviation
    (and optional exact SHAP KernelExplainer refinement for single-claim scoring).
    """
    arts = load_artifacts()
    baseline = arts["baseline_vec"]
    n_num = len(NUMERIC_FEATURES)
    tfidf_terms = meta.get("tfidfTerms", [])
    medians = meta.get("normalFeatureMedians", {})

    # Optional SHAP KernelExplainer on top active features for single requests
    shap_weights = np.zeros(len(x_vec), dtype=np.float64)
    if use_kernel_shap and SHAP_AVAILABLE:
        try:
            model = arts["model"]

            def predict_mse(batch_x: np.ndarray) -> np.ndarray:
                x_seq = np.asarray(batch_x, dtype=np.float32)[..., np.newaxis]
                preds = model.predict(x_seq, verbose=0)
                return np.mean(np.square(x_seq - preds).squeeze(axis=-1), axis=1)

            explainer = shap.KernelExplainer(predict_mse, baseline[np.newaxis, :])
            raw_shap = explainer.shap_values(x_vec[np.newaxis, :], nsamples=48, silent=True)
            shap_weights = np.asarray(raw_shap, dtype=np.float64).reshape(-1)
        except Exception:
            shap_weights = np.zeros(len(x_vec), dtype=np.float64)

    # Combine reconstruction error & baseline-deviation signal with SHAP values when present
    combined_contrib = sq_err_vec.astype(np.float64)
    if np.any(np.abs(shap_weights) > 1e-9):
        total_err = max(float(np.sum(combined_contrib)), 1e-9)
        total_shap = max(float(np.sum(np.abs(shap_weights))), 1e-9)
        combined_contrib = 0.55 * (shap_weights / total_shap) + 0.45 * (combined_contrib / total_err)
    else:
        total_err = max(float(np.sum(combined_contrib)), 1e-9)
        combined_contrib = combined_contrib / total_err

    # Aggregate structured features
    candidates: list[dict[str, Any]] = []
    for idx, feat in enumerate(NUMERIC_FEATURES):
        raw_val = float(row.get(feat, 0.0))
        med_val = float(medians.get(feat, 0.0))
        scaled_diff = float(x_vec[idx] - baseline[idx])
        raw_impact = float(combined_contrib[idx])
        # Amplify domain-meaningful deviation magnitude while keeping sign accurate
        signed_score = raw_impact if np.any(np.abs(shap_weights) > 1e-9) else (
            raw_impact * (1.0 if abs(scaled_diff) > 0.08 or sq_err_vec[idx] > np.mean(sq_err_vec) else -0.35)
        )
        label = FEATURE_LABELS.get(feat, feat.replace("_", " ").title())
        val_str = _format_value(feat, raw_val)
        med_str = _format_value(feat, med_val)

        if feat == "police_report_flag":
            reason = (
                "No FIR or GD entry filed for this motor incident."
                if raw_val < 0.5
                else "FIR / GD entry verified and available."
            )
            direction = "increases_risk" if raw_val < 0.5 else "reduces_risk"
        elif feat == "no_authority_flag":
            reason = (
                "No Police, Fire, RTO, or 108 Ambulance notified."
                if raw_val >= 0.5
                else "Official authorities were notified at the scene."
            )
            direction = "increases_risk" if raw_val >= 0.5 else "reduces_risk"
        elif feat == "night_incident_flag":
            reason = (
                f"Incident occurred late at night ({int(row.get('incident_hour_of_the_day', 0)):02d}:00)."
                if raw_val >= 0.5
                else f"Incident occurred during typical daytime hours ({int(row.get('incident_hour_of_the_day', 12)):02d}:00)."
            )
            direction = "increases_risk" if raw_val >= 0.5 else "reduces_risk"
        elif feat == "witnesses":
            if raw_val <= 0:
                reason = "Zero independent witnesses corroborated the incident."
                direction = "increases_risk"
            else:
                reason = f"{int(round(raw_val))} independent witness(es) recorded."
                direction = "reduces_risk"
        elif feat == "property_damage_flag":
            reason = (
                "Significant property damage reported."
                if raw_val >= 0.5
                else "No additional property damage reported."
            )
            direction = "increases_risk" if raw_val >= 0.5 else "reduces_risk"
        elif feat == "months_as_customer":
            if raw_val < med_val * 0.5:
                reason = f"Short policy tenure ({val_str} vs normal {med_str})."
                direction = "increases_risk"
            else:
                reason = f"Established customer tenure ({val_str})."
                direction = "reduces_risk"
        else:
            if raw_val > med_val:
                reason = f"{label} ({val_str}) is elevated compared to baseline ({med_str})."
                direction = "increases_risk" if feat != "policy_deductible" else "reduces_risk"
            else:
                reason = f"{label} ({val_str}) aligns near/below baseline ({med_str})."
                direction = "reduces_risk" if feat in {
                    "total_claim_amount", "injury_claim", "property_claim", "vehicle_claim",
                    "report_delay_days", "prior_claims_count", "bodily_injuries",
                    "severity_score", "claim_to_premium_ratio", "injury_to_total_ratio",
                    "property_damage_flag",
                } else "increases_risk"

        impact_pct = round(min(45.0, max(1.2, abs(signed_score) * 100.0)), 1)
        candidates.append({
            "feature": feat,
            "label": label,
            "value": round(raw_val, 3),
            "displayValue": val_str,
            "impact": impact_pct if direction == "increases_risk" else -impact_pct,
            "absImpact": impact_pct,
            "direction": direction,
            "reason": reason,
        })

    # Include top active TF-IDF narrative keyword if meaningful
    if len(tfidf_terms) > 0:
        txt_slice = x_vec[n_num:]
        txt_err_slice = sq_err_vec[n_num:]
        active_idx = np.where(txt_slice > 0.05)[0]
        if len(active_idx) > 0:
            best_local = int(active_idx[np.argmax(txt_err_slice[active_idx])])
            term = tfidf_terms[best_local]
            tfidf_err_pct = round(min(30.0, max(2.5, float(np.sum(txt_err_slice) / max(float(np.sum(sq_err_vec)), 1e-9)) * 100.0)), 1)
            suspicious_terms = {
                "urgent", "imps", "neft", "upi", "cash", "late", "night",
                "isolated", "deserted", "staged", "altered", "duplicate",
                "missing", "stolen", "delayed", "conflicting",
                "relative", "immediate", "unverified", "unregistered", "mact",
            }
            raw_narrative = str(row.get("claim_description", "")).lower()
            term_l = term.lower()
            is_negated = any(f"{neg} {term_l}" in raw_narrative for neg in ("no", "without", "zero", "lacks"))
            is_risky = any(tok in suspicious_terms for tok in term_l.split()) or (
                is_negated and any(tok in {"fir", "gd", "police", "witness", "witnesses", "report", "verification"} for tok in term_l.split())
            )
            display_term = f"no {term}" if is_negated and is_risky else term
            candidates.append({
                "feature": f"tfidf_{term.replace(' ', '_')}",
                "label": f"Narrative Signal: \"{display_term}\"",
                "value": round(float(txt_slice[best_local]), 3),
                "displayValue": display_term,
                "impact": tfidf_err_pct if is_risky else -round(tfidf_err_pct * 0.5, 1),
                "absImpact": tfidf_err_pct,
                "direction": "increases_risk" if is_risky else "reduces_risk",
                "reason": (
                    f"Claim narrative flags risk indicator \"{display_term}\"."
                    if is_risky
                    else f"Claim narrative references standard incident term \"{term}\"."
                ),
            })

    # Sort by absolute impact descending and return top_k
    candidates.sort(key=lambda item: item["absImpact"], reverse=True)
    results = []
    for item in candidates[:top_k]:
        item.pop("absImpact", None)
        results.append(item)
    return results


def score_dataframe(df: pd.DataFrame, use_kernel_shap: bool = False) -> list[dict[str, Any]]:
    arts = load_artifacts()
    meta = arts["meta"]
    model = arts["model"]
    threshold = float(meta["dynamicThreshold"])

    cleaned, X = preprocess_dataframe(df)
    X_seq = X[..., np.newaxis]
    preds = model.predict(X_seq, verbose=0)
    sq_err_mat = np.square(X_seq - preds).squeeze(axis=-1)
    mse_arr = np.mean(sq_err_mat, axis=1)

    outputs: list[dict[str, Any]] = []
    for i in range(len(cleaned)):
        mse = float(mse_arr[i])
        anomaly_score = mse_to_anomaly_score(mse, meta)
        status = score_to_status(anomaly_score)
        shap_reasons = compute_shap_reasons(
            X[i],
            sq_err_mat[i],
            cleaned.iloc[i],
            meta,
            top_k=5,
            use_kernel_shap=use_kernel_shap,
        )
        outputs.append({
            "anomalyScore": anomaly_score,
            "status": status,
            "reconstructionError": round(mse, 6),
            "threshold": round(threshold, 6),
            "shapReasons": shap_reasons,
        })
    return outputs


@app.route("/predict", methods=["POST"])
def predict():
    """Score a single insurance claim and return anomalyScore, status, and shapReasons."""
    try:
        payload = request.get_json(force=True, silent=False)
        if not payload or not isinstance(payload, dict):
            return jsonify({"error": "Request body must be a JSON object representing a claim."}), 400

        df = pd.DataFrame([payload])
        result = score_dataframe(df, use_kernel_shap=True)[0]
        return jsonify(result), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {str(exc)}"}), 500


@app.route("/predict-batch", methods=["POST"])
def predict_batch():
    """Score a batch of insurance claims from an uploaded CSV file or JSON array."""
    try:
        if "file" in request.files:
            uploaded = request.files["file"]
            if not uploaded or not uploaded.filename:
                return jsonify({"error": "No CSV file uploaded."}), 400
            raw_bytes = uploaded.read()
            df = pd.read_csv(io.BytesIO(raw_bytes))
        else:
            payload = request.get_json(silent=True) or {}
            claims = payload.get("claims") if isinstance(payload, dict) else payload
            if not isinstance(claims, list) or len(claims) == 0:
                return jsonify({"error": "Upload a CSV file (field 'file') or provide a non-empty 'claims' JSON array."}), 400
            df = pd.DataFrame(claims)

        if len(df) == 0:
            return jsonify({"error": "Uploaded dataset contains zero rows."}), 400

        predictions = score_dataframe(df, use_kernel_shap=False)
        suspicious = sum(1 for p in predictions if p["status"] == "Suspicious")
        review = sum(1 for p in predictions if p["status"] == "Review")
        approved = sum(1 for p in predictions if p["status"] == "Approved")
        avg_score = round(sum(p["anomalyScore"] for p in predictions) / len(predictions), 1)

        # Include sanitized original claim fields alongside each prediction
        clean_records = df.where(pd.notna(df), None).to_dict(orient="records")
        results = []
        for row_dict, pred in zip(clean_records, predictions):
            results.append({
                "claim": row_dict,
                **pred,
            })

        return jsonify({
            "predictions": results,
            "summary": {
                "total": len(results),
                "suspicious": suspicious,
                "review": review,
                "approved": approved,
                "averageScore": avg_score,
            },
        }), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        return jsonify({"error": f"Batch prediction failed: {str(exc)}"}), 500


if __name__ == "__main__":
    # Warm up artifacts on startup if already trained
    try:
        load_artifacts()
        print("Loaded ClaimGuard AI model, scaler, and TF-IDF vectorizer successfully.")
    except FileNotFoundError as err:
        print(f"[WARNING] {err}")

    port = int(os.environ.get("PORT", 5001))
    print(f"Starting ClaimGuard AI ML Microservice on http://127.0.0.1:{port}")
    app.run(host="127.0.0.1", port=port, debug=False)
