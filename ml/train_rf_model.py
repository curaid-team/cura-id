import json
import os
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType
import onnxruntime as ort

FEATURE_NAMES = ["age", "systolic_bp", "fasting_glucose", "cholesterol", "bmi"]

def generate_clinical_cohort(n_samples: int = 2500, seed: int = 42) -> pd.DataFrame:
    """Generates a balanced, clinically calibrated cardiometabolic screening cohort."""
    rng = np.random.default_rng(seed)

    age = rng.integers(22, 82, size=n_samples).astype(np.float32)
    bmi = np.clip(rng.normal(26.5, 4.8, size=n_samples), 16.5, 46.0).astype(np.float32)
    systolic_bp = np.clip(95 + 0.55 * age + 0.85 * bmi + rng.normal(0, 14, size=n_samples), 90, 210).astype(np.float32)
    fasting_glucose = np.clip(72 + 0.35 * age + 1.4 * bmi + rng.normal(0, 26, size=n_samples), 65, 310).astype(np.float32)
    cholesterol = np.clip(145 + 0.65 * age + 1.1 * bmi + rng.normal(0, 30, size=n_samples), 110, 360).astype(np.float32)

    # Balanced cardiometabolic risk logit (~50% high-risk clinical cohort)
    logit = (
        -17.2
        + 0.055 * age
        + 0.036 * systolic_bp
        + 0.030 * fasting_glucose
        + 0.013 * cholesterol
        + 0.090 * bmi
        + 1.10 * ((fasting_glucose >= 126) & (systolic_bp >= 140)).astype(np.float32)
        + rng.normal(0, 0.72, size=n_samples)
    )
    prob = 1.0 / (1.0 + np.exp(-logit))
    target = (prob >= 0.5).astype(np.int64)

    return pd.DataFrame({
        "age": np.round(age, 1),
        "systolic_bp": np.round(systolic_bp, 1),
        "fasting_glucose": np.round(fasting_glucose, 1),
        "cholesterol": np.round(cholesterol, 1),
        "bmi": np.round(bmi, 1),
        "high_risk": target,
    })

def export_trees_json(clf: RandomForestClassifier) -> list:
    """Exports exact trained CART tree structures for zero-dependency serverless parity."""
    trees = []
    for est in clf.estimators_:
        t = est.tree_
        probs = []
        for node_id in range(t.node_count):
            v = t.value[node_id][0]
            total = float(v[0] + v[1])
            probs.append(round(float(v[1] / total), 6) if total > 0 else 0.0)
        trees.append({
            "l": t.children_left.tolist(),
            "r": t.children_right.tolist(),
            "f": t.feature.tolist(),
            "t": [round(float(x), 4) for x in t.threshold.tolist()],
            "p": probs,
        })
    return trees

def main():
    os.makedirs("ml/data", exist_ok=True)
    os.makedirs("public/models", exist_ok=True)
    os.makedirs("src/lib", exist_ok=True)

    df = generate_clinical_cohort(n_samples=2500, seed=42)
    df.to_csv("ml/data/clinical_cohort.csv", index=False)

    X = df[FEATURE_NAMES].values.astype(np.float32)
    y = df["high_risk"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    clf = RandomForestClassifier(
        n_estimators=100,
        max_depth=12,
        min_samples_leaf=4,
        max_features="sqrt",
        class_weight="balanced",
        n_jobs=-1,
        random_state=42,
    )

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_validate(
        clf, X_train, y_train, cv=skf,
        scoring=["accuracy", "precision", "recall", "f1", "roc_auc"]
    )

    clf.fit(X_train, y_train)
    y_pred = clf.predict(X_test)
    y_prob = clf.predict_proba(X_test)[:, 1]

    metrics = {
        "modelVersion": "rf_v1.2_onnx",
        "nEstimators": 100,
        "maxDepth": 12,
        "features": FEATURE_NAMES,
        "featureImportances": {
            name: round(float(imp), 4)
            for name, imp in zip(FEATURE_NAMES, clf.feature_importances_)
        },
        "cv5FoldMean": {
            "accuracy": round(float(np.mean(cv_scores["test_accuracy"])), 4),
            "precision": round(float(np.mean(cv_scores["test_precision"])), 4),
            "recall": round(float(np.mean(cv_scores["test_recall"])), 4),
            "f1": round(float(np.mean(cv_scores["test_f1"])), 4),
            "rocAuc": round(float(np.mean(cv_scores["test_roc_auc"])), 4),
        },
        "holdoutTest": {
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(float(precision_score(y_test, y_pred)), 4),
            "recall": round(float(recall_score(y_test, y_pred)), 4),
            "f1": round(float(f1_score(y_test, y_pred)), 4),
            "rocAuc": round(float(roc_auc_score(y_test, y_prob)), 4),
            "confusionMatrix": confusion_matrix(y_test, y_pred).tolist(),
        },
    }

    # 1. Export ONNX binary
    initial_type = [("float_input", FloatTensorType([None, len(FEATURE_NAMES)]))]
    onnx_model = convert_sklearn(
        clf,
        initial_types=initial_type,
        target_opset=12,
        options={id(clf): {"zipmap": False}},
    )

    onnx_path = "public/models/cura_rf_model.onnx"
    with open(onnx_path, "wb") as f:
        f.write(onnx_model.SerializeToString())

    # 2. Export exact 100-tree JSON mirror for serverless fallback
    trees = export_trees_json(clf)
    with open("src/lib/rf-trees.json", "w") as f:
        json.dump(trees, f, separators=(",", ":"))

    # 3. Verify Python vs. ONNX Runtime parity (< 1e-5)
    sess = ort.InferenceSession(onnx_path, providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name
    _, ort_probs = sess.run(None, {input_name: X_test[:50]})
    max_diff = float(np.max(np.abs(ort_probs[:, 1] - y_prob[:50])))
    assert max_diff < 1e-5, f"ONNX parity check failed: max_diff={max_diff}"

    metrics["onnxParityMaxDiff"] = max_diff
    metrics["modelSizeKB"] = round(os.path.getsize(onnx_path) / 1024, 2)

    with open("src/lib/model-metadata.json", "w") as f:
        json.dump(metrics, f, indent=2)

    print("CURA-ID Random Forest Training & Export Complete!")
    print(f"  ONNX Model Size : {metrics['modelSizeKB']} KB")
    print(f"  Holdout Accuracy: {metrics['holdoutTest']['accuracy']*100:.2f}%")
    print(f"  Holdout Recall  : {metrics['holdoutTest']['recall']*100:.2f}%")
    print(f"  Holdout ROC-AUC : {metrics['holdoutTest']['rocAuc']:.4f}")
    print(f"  ONNX Parity Diff: {max_diff:.2e} (PASSED < 1e-5)")

if __name__ == "__main__":
    main()