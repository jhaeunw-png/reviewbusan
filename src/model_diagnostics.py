"""학습 중요도와 학습에 사용하지 않은 마지막 구간의 순열 중요도."""
import numpy as np
from sklearn.inspection import permutation_importance


def feature_diagnostics(final_model, evaluation_model, test_x, test_y, labels, repeats=5):
    estimator = final_model.steps[-1][1]
    grouped = {}
    if hasattr(estimator, "feature_importances_"):
        for name, importance in zip(final_model.steps[0][1].get_feature_names_out(), estimator.feature_importances_):
            key = "sgg_cd" if name.startswith("district__") else name.split("__", 1)[1]
            grouped[key] = grouped.get(key, 0.0) + float(importance)
    training = [{"feature": key, "label": labels.get(key, key), "value": value}
                for key, value in sorted(grouped.items(), key=lambda item: -item[1])]
    # final_model은 마지막 구간도 학습했으므로 평가에 쓰면 누출된다.
    # 테스트 이전에만 학습한 evaluation_model로 순열 중요도를 계산한다.
    permutation = permutation_importance(evaluation_model, test_x, test_y,
        scoring="neg_mean_absolute_error", n_repeats=repeats, random_state=42, n_jobs=1)
    holdout = [{"feature": key, "label": labels.get(key, key),
        "mae_increase_pp": float(mean), "std_pp": float(std)}
        for key, mean, std in zip(test_x.columns, permutation.importances_mean, permutation.importances_std)]
    holdout.sort(key=lambda item: -item["mae_increase_pp"])
    if not all(np.isfinite(row["mae_increase_pp"]) for row in holdout):
        raise ValueError("순열 중요도 계산 결과가 유효하지 않습니다.")
    return {"method": "tree_impurity" if training else "heldout_permutation",
        "training": training, "heldout_permutation": holdout, "permutation_repeats": repeats,
        "description": "순열 중요도는 해당 변수를 섞었을 때 테스트 MAE가 늘어난 %p. 상관된 변수는 서로 대체할 수 있으며 인과 효과가 아님"}
