from repositories.query import fetch_all


def get_demographics(start_ym, end_ym, sgg_cd):
    return fetch_all("""
        SELECT v.age_group, v.gender, SUM(v.visitor_counts) AS visitor_count,
               COUNT(DISTINCT v.base_ym) AS observed_months
        FROM age_gender_visitor_counts v
        JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
        WHERE v.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd)
        GROUP BY v.age_group, v.gender ORDER BY v.age_group, v.gender
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd))


def get_visitor_nationalities(start_ym, end_ym, sgg_cd, limit):
    return fetch_all("""
        SELECT n.nationality_id, n.nationality_cd, n.nationality_nm,
               SUM(v.visitor_counts) AS visitor_count
        FROM nationality_visitor_counts v
        JOIN nationalities n ON n.nationality_id = v.nationality_id
        JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
        WHERE v.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd)
        GROUP BY n.nationality_id, n.nationality_cd, n.nationality_nm
        ORDER BY visitor_count DESC, n.nationality_id LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, limit=limit))


def get_residences(start_ym, end_ym, sgg_cd, limit):
    return fetch_all("""
        SELECT v.origin_region_nm, v.origin_detail_nm, SUM(v.visitor_counts) AS visitor_count
        FROM residence_visitor_counts v
        JOIN sigungu s ON s.sgg_cd = v.sgg_cd AND s.sido_cd = '26'
        WHERE v.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR v.sgg_cd = :sgg_cd)
        GROUP BY v.origin_region_nm, v.origin_detail_nm
        ORDER BY visitor_count DESC, v.origin_region_nm, v.origin_detail_nm LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, limit=limit))
