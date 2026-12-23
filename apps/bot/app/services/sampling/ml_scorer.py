import numpy as np
from sklearn.ensemble import IsolationForest


def score_transactions_ml(feature_matrix: np.ndarray, contamination: float = 0.02) -> np.ndarray:
    features = np.asarray(feature_matrix, dtype=float)
    if features.ndim != 2:
        raise ValueError("feature_matrix harus berupa matriks dua dimensi.")
    if len(features) < 30:
        return np.zeros(len(features), dtype=float)
    model = IsolationForest(
        n_estimators=100,
        contamination=min(max(contamination, 0.001), 0.5),
        random_state=42,
        n_jobs=-1,
    )
    model.fit(features)
    raw = model.decision_function(features)
    return np.round(np.clip((0.5 - raw) * 100, 0, 100), 2)
