from repositories import stay_metrics
from services.validation import validate_filters
from services.responses import period_response


def get_stay_metrics(start_ym, end_ym, sgg_cd=None):
    months = validate_filters(start_ym, end_ym, sgg_cd)
    times, ratios = stay_metrics.get_stay_metrics(start_ym, end_ym, sgg_cd)
    time_map = {row["base_ym"]: row for row in times}
    ratio_map = {row["base_ym"]: row for row in ratios}
    points = [{"base_ym": month,
               "avg_stay_minutes": time_map.get(month, {}).get("avg_stay_minutes"),
               "stay_ratio_pct": ratio_map.get(month, {}).get("stay_ratio_pct"),
               "stay_time_observed_districts": time_map.get(month, {}).get("observed_districts", 0),
               "stay_ratio_observed_districts": ratio_map.get(month, {}).get("observed_districts", 0)}
              for month in months]
    return period_response(start_ym, end_ym, sgg_cd, points,
                     aggregation="수집된 구군별 월 지표의 단순평균(방문자 가중평균 아님)")
