"""
ClaimGuard AI — Phase 2: Data Pipeline & Hybrid Autoencoder-LSTM Model Training

Steps:
1. Loads & cleans insurance_claims.csv (handles missing values, '?' tokens, casing,
   and optional missing columns if a real Kaggle CSV is swapped in).
2. Extracts structured numeric/ordinal/engineered features + fits MinMaxScaler -> scaler.pkl
3. Extracts TF-IDF text features from claim descriptions -> tfidf.pkl
4. Trains a Hybrid Autoencoder-LSTM neural network primarily on legitimate (normal)
   claims so fraudulent/anomalous claims yield high reconstruction error.
5. Calculates a dynamic reconstruction-error threshold calibrated against normal &
   held-out validation claims.
6. Exports:
   - scaler.pkl
   - tfidf.pkl
   - claimguard_model.keras
   - model_meta.json (feature order, dynamic threshold, metrics, baseline stats)
"""

from __future__ import annotations

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import precision_score, recall_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler
import tensorflow as tf
from tensorflow.keras import layers, models, callbacks

BASE_DIR = Path(__file__).parent
DATA_PATH = BASE_DIR / "insurance_claims.csv"
SCALER_PATH = BASE_DIR / "scaler.pkl"
TFIDF_PATH = BASE_DIR / "tfidf.pkl"
MODEL_PATH = BASE_DIR / "claimguard_model.keras"
META_PATH = BASE_DIR / "model_meta.json"

NUMERIC_FEATURES = [
    "months_as_customer",
    "age",
    "policy_deductible",
    "policy_annual_premium",
    "incident_hour_of_the_day",
    "number_of_vehicles_involved",
    "bodily_injuries",
    "witnesses",
    "total_claim_amount",
    "injury_claim",
    "property_claim",
    "vehicle_claim",
    "report_delay_days",
    "prior_claims_count",
    "severity_score",
    "police_report_flag",
    "property_damage_flag",
    "no_authority_flag",
    "night_incident_flag",
    "claim_to_premium_ratio",
    "injury_to_total_ratio",
]

FEATURE_LABELS = {
    "months_as_customer": "Customer Tenure (Months)",
    "age": "Policyholder Age",
    "policy_deductible": "Compulsory/Voluntary Deductible (₹)",
    "policy_annual_premium": "Annual OD+TP Premium (₹)",
    "incident_hour_of_the_day": "Incident Hour of Day",
    "number_of_vehicles_involved": "Vehicles Involved",
    "bodily_injuries": "Bodily Injuries (PA / TP)",
    "witnesses": "Independent Witnesses",
    "total_claim_amount": "Total Claim Amount (₹)",
    "injury_claim": "PA / Third-Party Injury Claim (₹)",
    "property_claim": "Third-Party Property Damage (₹)",
    "vehicle_claim": "Own Damage / Vehicle Claim (₹)",
    "report_delay_days": "Intimation Delay (Days)",
    "prior_claims_count": "Prior Claims Count",
    "severity_score": "Damage Severity Level",
    "police_report_flag": "FIR / GD Entry Available",
    "property_damage_flag": "Third-Party Property Damage Flag",
    "no_authority_flag": "No Police / 108 Notified",
    "night_incident_flag": "Late-Night Incident Flag",
    "claim_to_premium_ratio": "Claim-to-Premium Ratio",
    "injury_to_total_ratio": "Injury-to-Total Claim Ratio",
}

SEVERITY_MAP = {
    "trivial damage": 0.0,
    "minor damage": 1.0,
    "major damage": 2.0,
    "total loss": 3.0,
}

TFIDF_MAX_FEATURES = 36
SEED = 42


def set_seeds(seed: int = SEED) -> None:
    np.random.seed(seed)
    tf.random.set_seed(seed)


def _to_numeric(series: pd.Series, default: float = 0.0) -> pd.Series:
    return pd.to_numeric(series, errors="coerce").fillna(default)


def clean_and_engineer(df: pd.DataFrame) -> pd.DataFrame:
    """Clean raw insurance claims dataframe and engineer model-ready features."""
    df = df.copy()
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    df = df.replace(["?", "NA", "N/A", "null", "None", ""], np.nan)

    if "claim_category" not in df.columns and "vehicle_segment" in df.columns:
        df["claim_category"] = df["vehicle_segment"]
    if "claim_description" not in df.columns and "surveyor_notes" in df.columns:
        df["claim_description"] = df["surveyor_notes"]

    # Defaults for optional columns (supports Indian Motor Insurance CSVs)
    defaults = {
        "months_as_customer": 48,
        "age": 36,
        "policy_deductible": 2000,
        "policy_annual_premium": 15000.0,
        "incident_hour_of_the_day": 12,
        "number_of_vehicles_involved": 1,
        "bodily_injuries": 0,
        "witnesses": 1,
        "injury_claim": 0.0,
        "property_claim": 0.0,
        "vehicle_claim": 0.0,
        "total_claim_amount": 0.0,
        "report_delay_days": 1,
        "prior_claims_count": 0,
        "incident_severity": "Minor Damage",
        "police_report_available": "YES",
        "property_damage": "NO",
        "authorities_contacted": "Police (FIR)",
        "incident_type": "Own Damage Collision",
        "collision_type": "Front Collision",
        "claim_description": "",
    }
    for col, val in defaults.items():
        if col not in df.columns:
            df[col] = val

    numeric_raw = [
        "months_as_customer", "age", "policy_deductible", "policy_annual_premium",
        "incident_hour_of_the_day", "number_of_vehicles_involved", "bodily_injuries",
        "witnesses", "injury_claim", "property_claim", "vehicle_claim",
        "total_claim_amount", "report_delay_days", "prior_claims_count",
    ]
    for col in numeric_raw:
        med = pd.to_numeric(df[col], errors="coerce").median()
        fallback = float(defaults[col]) if pd.isna(med) else float(med)
        df[col] = _to_numeric(df[col], fallback)

    # Recompute total_claim_amount if zero/missing while components exist
    component_sum = df["injury_claim"] + df["property_claim"] + df["vehicle_claim"]
    df["total_claim_amount"] = np.where(
        (df["total_claim_amount"] <= 0) & (component_sum > 0),
        component_sum,
        df["total_claim_amount"],
    )

    # Engineered numeric indicators
    sev_clean = df["incident_severity"].fillna("minor damage").astype(str).str.strip().str.lower()
    df["severity_score"] = sev_clean.map(SEVERITY_MAP).fillna(1.0)

    pr_clean = df["police_report_available"].fillna("YES").astype(str).str.strip().str.upper()
    df["police_report_flag"] = pr_clean.isin(["YES", "Y", "TRUE", "1"]).astype(float)

    pd_clean = df["property_damage"].fillna("NO").astype(str).str.strip().str.upper()
    df["property_damage_flag"] = pd_clean.isin(["YES", "Y", "TRUE", "1"]).astype(float)

    auth_clean = df["authorities_contacted"].fillna("none").astype(str).str.strip().str.lower()
    df["no_authority_flag"] = auth_clean.isin(["none", "na", "", "unknown"]).astype(float)

    hr = df["incident_hour_of_the_day"].clip(0, 23)
    df["night_incident_flag"] = ((hr <= 4) | (hr >= 22)).astype(float)

    safe_premium = df["policy_annual_premium"].clip(lower=100.0)
    df["claim_to_premium_ratio"] = (df["total_claim_amount"] / safe_premium).clip(0, 120)

    safe_total = df["total_claim_amount"].clip(lower=1.0)
    df["injury_to_total_ratio"] = (df["injury_claim"] / safe_total).clip(0, 1.0)

    # Build combined text corpus for TF-IDF vectorization
    desc = df["claim_description"].fillna("").astype(str).str.strip()
    fallback_text = (
        df["incident_type"].fillna("").astype(str)
        + " "
        + df["incident_severity"].fillna("").astype(str)
        + " "
        + df["collision_type"].fillna("").astype(str)
        + " authorities "
        + df["authorities_contacted"].fillna("none").astype(str)
    )
    df["combined_text"] = np.where(desc.str.len() > 3, desc + " " + fallback_text, fallback_text)

    if "fraud_reported" in df.columns:
        df["is_fraud"] = (
            df["fraud_reported"].fillna("N").astype(str).str.strip().str.upper().isin(["Y", "YES", "1", "TRUE"]).astype(int)
        )
    else:
        df["is_fraud"] = 0

    return df


def build_hybrid_autoencoder_lstm(n_features: int) -> tf.keras.Model:
    """
    Hybrid Autoencoder-LSTM architecture.
    Input shape: (batch, n_features, 1) treated as a structured feature sequence
    so the LSTM layers capture cross-feature dependencies while the dense
    bottleneck performs compressed reconstruction.
    """
    inputs = layers.Input(shape=(n_features, 1), name="claim_sequence_input")

    # Encoder (LSTM -> Dense Bottleneck)
    x = layers.LSTM(48, activation="tanh", return_sequences=True, name="encoder_lstm_1")(inputs)
    x = layers.Dropout(0.15, name="encoder_dropout")(x)
    x = layers.LSTM(24, activation="tanh", return_sequences=False, name="encoder_lstm_2")(x)
    x = layers.Dense(20, activation="relu", name="encoder_dense")(x)
    latent = layers.Dense(10, activation="relu", name="latent_bottleneck")(x)

    # Decoder (RepeatVector -> LSTM -> Reconstruction)
    x = layers.Dense(20, activation="relu", name="decoder_dense")(latent)
    x = layers.RepeatVector(n_features, name="repeat_vector")(x)
    x = layers.LSTM(24, activation="tanh", return_sequences=True, name="decoder_lstm_1")(x)
    x = layers.LSTM(48, activation="tanh", return_sequences=True, name="decoder_lstm_2")(x)
    outputs = layers.TimeDistributed(layers.Dense(1, activation="sigmoid"), name="reconstructed_output")(x)

    model = models.Model(inputs=inputs, outputs=outputs, name="ClaimGuard_Hybrid_AE_LSTM")
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1.5e-3), loss="mse")
    return model


def reconstruction_errors(model: tf.keras.Model, X_seq: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Return per-sample MSE and per-feature squared error matrix."""
    preds = model.predict(X_seq, verbose=0)
    sq_err = np.square(X_seq - preds).squeeze(axis=-1)
    sample_mse = np.mean(sq_err, axis=1)
    return sample_mse, sq_err


def main() -> None:
    set_seeds()

    if not DATA_PATH.exists():
        print("insurance_claims.csv not found. Generating synthetic dataset first...")
        from generate_dataset import generate_dataset
        generate_dataset(DATA_PATH)

    print(f"Loading dataset from {DATA_PATH}...")
    raw_df = pd.read_csv(DATA_PATH)
    df = clean_and_engineer(raw_df)
    print(f"Cleaned rows: {len(df)} | Fraud rate: {df['is_fraud'].mean():.1%}")

    # Fit preprocessing strictly on normal (legitimate) training data if labels exist,
    # while ensuring full vocabulary coverage for TF-IDF.
    normal_df = df[df["is_fraud"] == 0].copy()
    fraud_df = df[df["is_fraud"] == 1].copy()

    if len(normal_df) < 50:
        normal_df = df.copy()
        fraud_df = pd.DataFrame(columns=df.columns)

    train_norm, val_norm = train_test_split(normal_df, test_size=0.2, random_state=SEED)

    # 1. Fit Min-Max Scaler on structured numeric features (fit on normal training claims)
    scaler = MinMaxScaler(feature_range=(0, 1))
    X_train_num = scaler.fit_transform(train_norm[NUMERIC_FEATURES].values)
    X_val_norm_num = scaler.transform(val_norm[NUMERIC_FEATURES].values)

    # Clip scaled values during transform so extreme fraud anomalies still preserve signal cleanly
    X_train_num = np.clip(X_train_num, 0.0, 1.0)
    X_val_norm_num = np.clip(X_val_norm_num, 0.0, 1.0)

    # 2. Fit TF-IDF vectorizer on claim descriptions across training corpus
    tfidf = TfidfVectorizer(
        max_features=TFIDF_MAX_FEATURES,
        stop_words="english",
        ngram_range=(1, 2),
        sublinear_tf=True,
    )
    tfidf.fit(df["combined_text"].values)
    X_train_txt = tfidf.transform(train_norm["combined_text"].values).toarray()
    X_val_norm_txt = tfidf.transform(val_norm["combined_text"].values).toarray()

    # Combine structured + TF-IDF features
    X_train = np.hstack([X_train_num, X_train_txt]).astype(np.float32)
    X_val_norm = np.hstack([X_val_norm_num, X_val_norm_txt]).astype(np.float32)

    X_train_seq = X_train[..., np.newaxis]
    X_val_norm_seq = X_val_norm[..., np.newaxis]
    n_features = X_train.shape[1]
    print(f"Feature vector size: {n_features} ({len(NUMERIC_FEATURES)} structured + {X_train_txt.shape[1]} TF-IDF)")

    # Save scaler & tfidf artifacts
    joblib.dump(scaler, SCALER_PATH)
    joblib.dump(tfidf, TFIDF_PATH)
    print(f"Saved {SCALER_PATH.name} and {TFIDF_PATH.name}")

    # 3. Build & train Hybrid Autoencoder-LSTM on legitimate claims
    model = build_hybrid_autoencoder_lstm(n_features)
    model.summary()

    early_stop = callbacks.EarlyStopping(
        monitor="val_loss",
        patience=5,
        restore_best_weights=True,
    )
    reduce_lr = callbacks.ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.5,
        patience=3,
        min_lr=1e-5,
    )

    print("Training Hybrid Autoencoder-LSTM model...")
    history = model.fit(
        X_train_seq,
        X_train_seq,
        validation_data=(X_val_norm_seq, X_val_norm_seq),
        epochs=28,
        batch_size=32,
        shuffle=True,
        callbacks=[early_stop, reduce_lr],
        verbose=2,
    )

    # 4. Calculate dynamic threshold from normal validation reconstruction errors
    norm_errors, _ = reconstruction_errors(model, X_val_norm_seq)
    err_mean = float(np.mean(norm_errors))
    err_std = float(np.std(norm_errors))
    p95 = float(np.percentile(norm_errors, 95))
    stat_threshold = err_mean + 2.5 * err_std
    dynamic_threshold = float(max(p95, stat_threshold))

    # Evaluate against mixed holdout (normal val + fraud claims)
    metrics = {}
    all_normal_mean_err = float(np.mean(norm_errors))
    fraud_mean_err = all_normal_mean_err * 2.5

    if len(fraud_df) > 0:
        X_fraud_num = np.clip(scaler.transform(fraud_df[NUMERIC_FEATURES].values), 0.0, 1.5)
        X_fraud_txt = tfidf.transform(fraud_df["combined_text"].values).toarray()
        X_fraud = np.hstack([X_fraud_num, X_fraud_txt]).astype(np.float32)
        X_fraud_seq = X_fraud[..., np.newaxis]
        fraud_errors, _ = reconstruction_errors(model, X_fraud_seq)
        fraud_mean_err = float(np.mean(fraud_errors))

        y_true = np.concatenate([np.zeros(len(norm_errors)), np.ones(len(fraud_errors))])
        y_scores = np.concatenate([norm_errors, fraud_errors])
        y_pred = (y_scores >= dynamic_threshold).astype(int)

        metrics = {
            "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
            "rocAuc": round(float(roc_auc_score(y_true, y_scores)), 4),
            "valNormalSamples": int(len(norm_errors)),
            "fraudEvalSamples": int(len(fraud_errors)),
        }
        print(f"Validation Metrics @ threshold={dynamic_threshold:.6f}: {metrics}")
        print(f"Mean MSE — Normal: {all_normal_mean_err:.6f} | Fraud: {fraud_mean_err:.6f}")

    # 5. Export Keras model & metadata
    model.save(MODEL_PATH)
    print(f"Saved model -> {MODEL_PATH}")

    # Per-feature medians on normal data (used for plain-English SHAP direction labels)
    normal_medians = {
        col: round(float(train_norm[col].median()), 4) for col in NUMERIC_FEATURES
    }
    tfidf_terms = list(tfidf.get_feature_names_out())

    meta = {
        "modelName": "ClaimGuard Hybrid Autoencoder-LSTM",
        "version": "1.0.0",
        "nFeatures": int(n_features),
        "numericFeatures": NUMERIC_FEATURES,
        "featureLabels": FEATURE_LABELS,
        "tfidfTerms": tfidf_terms,
        "normalFeatureMedians": normal_medians,
        "normalFeatureMean": np.mean(X_train, axis=0).round(6).tolist(),
        "dynamicThreshold": round(dynamic_threshold, 6),
        "normalErrorMean": round(err_mean, 6),
        "normalErrorStd": round(err_std, 6),
        "normalErrorP95": round(p95, 6),
        "fraudErrorMean": round(fraud_mean_err, 6),
        "finalTrainLoss": round(float(history.history["loss"][-1]), 6),
        "finalValLoss": round(float(history.history["val_loss"][-1]), 6),
        "epochsTrained": len(history.history["loss"]),
        "metrics": metrics,
        "scoreBands": {
            "approvedMax": 39,
            "reviewMax": 69,
            "suspiciousMin": 70,
        },
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Saved metadata -> {META_PATH}")


if __name__ == "__main__":
    main()
