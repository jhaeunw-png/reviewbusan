from repositories.query import fetch_all


def get_sources(start_ym, end_ym, visitor_type='전체'):
    params = dict(start_ym=start_ym, end_ym=end_ym, visitor_type=visitor_type)
    queries = {
        'visitors': """
            SELECT sgg_cd, base_ym, SUM(visitor_counts) AS total,
                   SUM(CASE WHEN :visitor_type = '전체'
                       OR (:visitor_type = '내국인' AND visitor_type IN ('현지인', '외지인'))
                       OR visitor_type = :visitor_type THEN visitor_counts ELSE 0 END) AS selected_total,
                   SUM(CASE WHEN visitor_type = '현지인' THEN visitor_counts ELSE 0 END) AS local_count,
                   SUM(CASE WHEN visitor_type = '외지인' THEN visitor_counts ELSE 0 END) AS outside,
                   SUM(CASE WHEN visitor_type = '외국인' THEN visitor_counts ELSE 0 END) AS foreign_count
            FROM visitor_type_counts WHERE base_ym BETWEEN :start_ym AND :end_ym
            GROUP BY sgg_cd, base_ym HAVING COUNT(DISTINCT visitor_type) = 3 AND COUNT(visitor_counts) = 3
        """,
        'spending': """
            SELECT a.sgg_cd, a.base_ym,
                   SUM(CASE WHEN c.industry_nm = '전체' THEN a.spend_amt ELSE 0 END) AS total,
                   SUM(CASE WHEN c.industry_nm = '숙박업' THEN a.spend_amt ELSE 0 END) AS lodging
            FROM tourism_category_amounts a JOIN tourism_categories c ON c.industry_id = a.industry_id
            WHERE a.base_ym BETWEEN :start_ym AND :end_ym AND c.industry_nm IN ('전체', '숙박업')
            GROUP BY a.sgg_cd, a.base_ym HAVING COUNT(DISTINCT c.industry_nm) = 2
        """,
        'residences': """
            SELECT v.sgg_cd, v.base_ym, SUM(v.visitor_counts) AS total,
                   SUM(CASE WHEN v.origin_region_nm IN ('서울특별시', '경기도', '인천광역시')
                       THEN v.visitor_counts ELSE 0 END) AS capital
            FROM residence_visitor_counts v JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
            WHERE v.base_ym BETWEEN :start_ym AND :end_ym
              AND NOT (v.origin_region_nm = '부산광역시' AND v.origin_detail_nm = s.sgg_nm)
            GROUP BY v.sgg_cd, v.base_ym
        """,
        'stays': """
            SELECT sgg_cd, base_ym, stay_ratio_pct AS ratio FROM stay_visitor_ratios
            WHERE base_ym BETWEEN :start_ym AND :end_ym AND stay_ratio_pct IS NOT NULL
        """,
        'transport': """
            SELECT sgg_cd, base_ym, SUM(use_cnt) AS total FROM public_transport_counts
            WHERE base_ym BETWEEN :start_ym AND :end_ym
            GROUP BY sgg_cd, base_ym
        """,
    }
    return {key: fetch_all(query, params) for key, query in queries.items()}
