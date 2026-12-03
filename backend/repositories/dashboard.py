from sqlalchemy import text

from db import get_connection


VISITOR_FILTER = """(
    :visitor_type = '전체'
    OR (:visitor_type = '내국인' AND v.visitor_type IN ('현지인', '외지인'))
    OR v.visitor_type = :visitor_type
)"""


def get_monthly_facts(start_ym, end_ym, sgg_cd=None, visitor_type="전체"):
    params = dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, visitor_type=visitor_type)
    params['spending_type_count'] = {'전체': 3, '내국인': 2}.get(visitor_type, 1)
    queries = {
        "visitors": f"""
            SELECT v.sgg_cd, v.base_ym, SUM(v.visitor_counts) AS observed_total,
                   COUNT(v.visitor_counts) AS observed_count, COUNT(*) AS row_count
            FROM visitor_type_counts v
            JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
            WHERE v.base_ym BETWEEN :start_ym AND :end_ym
              AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd) AND {VISITOR_FILTER}
            GROUP BY v.sgg_cd, v.base_ym
        """,
        "spending": f"""
            SELECT v.sgg_cd, v.base_ym,
                   CASE WHEN COUNT(*) = :spending_type_count THEN SUM(v.spend_amt) END AS observed_total,
                   COUNT(*) AS observed_count
            FROM (
                SELECT a.sgg_cd, a.base_ym, a.spend_amt,
                       CONVERT('외국인' USING utf8mb4) COLLATE utf8mb4_unicode_ci AS visitor_type
                FROM tourism_category_amounts a
                JOIN tourism_categories c ON c.industry_id = a.industry_id AND c.industry_nm = '전체'
                WHERE a.base_ym BETWEEN :start_ym AND :end_ym
                  AND (:sgg_cd IS NULL OR a.sgg_cd = :sgg_cd)
                UNION ALL
                SELECT CONVERT(a.sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci,
                       CONVERT(a.base_ym USING utf8mb4) COLLATE utf8mb4_unicode_ci,
                       a.spend_amt, CONVERT(a.visitor_type USING utf8mb4) COLLATE utf8mb4_unicode_ci
                FROM domestic_tourism_category_amounts a
                JOIN tourism_categories c ON c.industry_id = a.industry_id AND c.industry_nm = '전체'
                WHERE a.base_ym BETWEEN :start_ym AND :end_ym
                  AND (:sgg_cd IS NULL OR a.sgg_cd = :sgg_cd)
            ) v
            JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
            WHERE {VISITOR_FILTER}
            GROUP BY v.sgg_cd, v.base_ym
        """,
        "transport": """
            SELECT p.sgg_cd, p.base_ym, SUM(p.use_cnt) AS observed_total,
                   COUNT(*) AS observed_count,
                   GROUP_CONCAT(DISTINCT p.user_type_cd ORDER BY p.user_type_cd) AS user_types
            FROM public_transport_counts p
            JOIN sigungu s ON s.sgg_cd = p.sgg_cd AND s.sido_cd = '26'
            WHERE p.base_ym BETWEEN :start_ym AND :end_ym
              AND (:sgg_cd IS NULL OR p.sgg_cd = :sgg_cd)
            GROUP BY p.sgg_cd, p.base_ym
        """,
    }
    with get_connection() as connection:
        return {
            name: [dict(row) for row in connection.execute(text(query), params).mappings()]
            for name, query in queries.items()
        }
