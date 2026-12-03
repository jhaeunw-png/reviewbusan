from repositories.query import fetch_all


def get_foreign_interests(start_ym, end_ym, sgg_cd, limit):
    # Aggregate language groups before applying LIMIT so each destination appears once.
    return fetch_all("""
        SELECT i.content_id, c.content_nm AS representative_nm,
               SUM(i.visitor_counts) AS visitor_count
        FROM tourism_interest_counts i
        JOIN tourism_contents c ON c.content_id = i.content_id
        JOIN sigungu s ON s.sgg_cd = i.sgg_cd AND s.sido_cd = '26'
        WHERE i.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR i.sgg_cd = :sgg_cd)
          AND i.language IN ('영어권', '일본어', '중간체', '중번체')
        GROUP BY i.content_id, c.content_nm
        ORDER BY visitor_count DESC, i.content_id LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, limit=limit))


def get_interests(start_ym, end_ym, sgg_cd, language, limit):
    return fetch_all("""
        SELECT i.content_id, i.language, l.content_nm, l.content_url,
               c.content_nm AS representative_nm, c.latitude, c.longitude, SUM(i.visitor_counts) AS visitor_count
        FROM tourism_interest_counts i
        JOIN tourism_content_localizations l ON l.content_id = i.content_id AND l.language = i.language
        JOIN tourism_contents c ON c.content_id = i.content_id
        JOIN sigungu s ON s.sgg_cd = i.sgg_cd AND s.sido_cd = '26'
        WHERE i.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR i.sgg_cd = :sgg_cd)
          AND (:language IS NULL OR i.language = :language)
        GROUP BY i.content_id, i.language, l.content_nm, l.content_url, c.content_nm, c.latitude, c.longitude
        ORDER BY visitor_count DESC, i.content_id, i.language LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, language=language, limit=limit))


def get_navigation(start_ym, end_ym, sgg_cd, audience_type, place_type, limit):
    return fetch_all("""
        SELECT p.poi_id, p.sgg_cd, s.sgg_nm, p.place_nm, p.place_type,
               p.category_nm, p.latitude, p.longitude, SUM(n.search_cnt) AS search_count
        FROM navigation_search_counts n
        JOIN tourism_places p ON p.poi_id = n.poi_id
        JOIN sigungu s ON s.sgg_cd = n.sgg_cd AND s.sido_cd = '26'
        WHERE n.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR n.sgg_cd = :sgg_cd)
          AND n.audience_type = :audience_type
          AND (:place_type IS NULL OR p.place_type = :place_type)
        GROUP BY p.poi_id, p.sgg_cd, s.sgg_nm, p.place_nm, p.place_type,
                 p.category_nm, p.latitude, p.longitude
        ORDER BY search_count DESC, p.poi_id LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd,
              audience_type=audience_type, place_type=place_type, limit=limit))
