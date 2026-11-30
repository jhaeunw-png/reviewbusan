from repositories.query import fetch_all


def get_stay_metrics(start_ym, end_ym, sgg_cd):
    params = dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd)
    # Aggregate independently; joining the two fact tables would multiply observations.
    times = fetch_all("""
        SELECT v.base_ym, AVG(v.avg_stay_minutes) AS avg_stay_minutes, COUNT(*) AS observed_districts
        FROM visitor_stay_times v JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
        WHERE v.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd)
        GROUP BY v.base_ym ORDER BY v.base_ym
    """, params)
    ratios = fetch_all("""
        SELECT v.base_ym, AVG(v.stay_ratio_pct) AS stay_ratio_pct, COUNT(*) AS observed_districts
        FROM stay_visitor_ratios v JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
        WHERE v.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd)
        GROUP BY v.base_ym ORDER BY v.base_ym
    """, params)
    return times, ratios
