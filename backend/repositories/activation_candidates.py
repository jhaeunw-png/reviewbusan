from sqlalchemy import bindparam, text

from db import get_connection
from repositories import facilities


def less_visible_places(records, known_places, minimum_months):
    known_ids = {str(place['place_id']) for source in ('interest', 'interest_domestic', 'interest_foreign')
                 for place in known_places.get(source, [])}
    def destination(place):
        codes = set((place.get('large_category_codes') or '').split(','))
        return bool(codes & {'A01', 'NA', 'A02', 'VE', 'HS', 'A03', 'LS', 'EX', 'C01'}) \
            and not codes & {'A05', 'FD', 'AC', 'B02', 'A04', 'SH'}
    return [{**place, 'interest_rank': index + 1} for index, place in enumerate(records)
            if str(place['place_id']) not in known_ids and place.get('place_name')
            and destination(place)
            and place.get('total') is not None and place['total'] > 0
            and place['observed_months'] >= minimum_months][:3]


def get_evidence(months, visitor_type):
    params = {'months': months, 'visitor_type': visitor_type,
              'audience': '외지인' if visitor_type == '외지인' else '전체'}
    queries = {
        'visitors': '''
            SELECT sgg_cd, SUM(total) AS total, SUM(external) AS external,
                   SUM(selected_external) AS selected_external, COUNT(*) AS observed_months
            FROM (
                SELECT sgg_cd, base_ym, SUM(visitor_counts) AS total,
                       SUM(CASE WHEN visitor_type != '현지인' THEN visitor_counts ELSE 0 END) AS external,
                       SUM(CASE WHEN (:visitor_type IN ('전체', '현지인') AND visitor_type != '현지인')
                            OR (:visitor_type = '내국인' AND visitor_type = '외지인')
                            OR (:visitor_type IN ('외지인', '외국인') AND visitor_type = :visitor_type)
                            THEN visitor_counts ELSE 0 END) AS selected_external
                FROM visitor_type_counts WHERE base_ym IN :months
                GROUP BY sgg_cd, base_ym HAVING COUNT(DISTINCT visitor_type) = 3 AND COUNT(visitor_counts) = 3
            ) v GROUP BY sgg_cd
        ''',
        'spending': '''
            SELECT complete.sgg_cd, SUM(complete.total) AS total, SUM(complete.selected_total) AS selected_total,
                   SUM(visits.external_visits) AS matched_external_visits,
                   SUM(visits.selected_external_visits) AS matched_selected_visits, COUNT(*) AS observed_months FROM (
                SELECT sgg_cd, base_ym, SUM(spend_amt) AS total,
                       SUM(CASE WHEN :visitor_type IN ('전체', '현지인')
                           OR (:visitor_type IN ('내국인', '외지인') AND visitor_type='외지인')
                           OR (:visitor_type='외국인' AND visitor_type='외국인') THEN spend_amt ELSE 0 END) AS selected_total
                FROM (
                    SELECT CONVERT(a.sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci AS sgg_cd,
                           CONVERT(a.base_ym USING utf8mb4) COLLATE utf8mb4_unicode_ci AS base_ym,
                           a.spend_amt, CONVERT('외국인' USING utf8mb4) COLLATE utf8mb4_unicode_ci AS visitor_type
                    FROM tourism_category_amounts a JOIN tourism_categories c ON c.industry_id=a.industry_id
                    WHERE a.base_ym IN :months AND c.industry_nm='전체'
                    UNION ALL
                    SELECT CONVERT(a.sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci,
                           CONVERT(a.base_ym USING utf8mb4) COLLATE utf8mb4_unicode_ci, a.spend_amt,
                           CONVERT(a.visitor_type USING utf8mb4) COLLATE utf8mb4_unicode_ci
                    FROM domestic_tourism_category_amounts a JOIN tourism_categories c ON c.industry_id=a.industry_id
                    WHERE a.base_ym IN :months AND c.industry_nm='전체'
                ) amounts WHERE visitor_type IN ('외지인', '외국인') GROUP BY sgg_cd, base_ym
                HAVING COUNT(*)=2 AND COUNT(DISTINCT visitor_type)=2 AND COUNT(spend_amt)=2
            ) complete JOIN (
                SELECT CONVERT(sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci AS sgg_cd,
                       CONVERT(base_ym USING utf8mb4) COLLATE utf8mb4_unicode_ci AS base_ym,
                       SUM(visitor_counts) AS external_visits,
                       SUM(CASE WHEN :visitor_type IN ('전체', '현지인')
                           OR (:visitor_type IN ('내국인', '외지인') AND visitor_type='외지인')
                           OR (:visitor_type='외국인' AND visitor_type='외국인') THEN visitor_counts ELSE 0 END) AS selected_external_visits
                FROM visitor_type_counts WHERE base_ym IN :months AND visitor_type IN ('외지인', '외국인')
                GROUP BY sgg_cd, base_ym HAVING COUNT(*)=2 AND COUNT(DISTINCT visitor_type)=2 AND COUNT(visitor_counts)=2
            ) visits ON visits.sgg_cd=complete.sgg_cd AND visits.base_ym=complete.base_ym
            GROUP BY complete.sgg_cd
        ''',
        'interest': '''
            SELECT sgg_cd, SUM(visitor_counts) AS total, COUNT(DISTINCT base_ym) AS observed_months
            FROM tourism_interest_counts WHERE base_ym IN :months
              AND (:visitor_type='전체' OR (:visitor_type='외국인' AND language!='내국인')
                   OR (:visitor_type!='외국인' AND language='내국인'))
            GROUP BY sgg_cd
        ''',
        'navigation': '''
            SELECT n.sgg_cd, SUM(n.search_cnt) AS total, COUNT(DISTINCT n.base_ym) AS observed_months
            FROM navigation_search_counts n JOIN tourism_places p ON p.poi_id=n.poi_id
            WHERE n.base_ym IN :months AND n.audience_type=:audience AND p.place_type='관광지'
            GROUP BY n.sgg_cd
        ''',
    }
    with get_connection() as connection:
        result = {name: {row['sgg_cd']: dict(row) for row in connection.execute(
            text(query).bindparams(bindparam('months', expanding=True)), params).mappings()}
            for name, query in queries.items()}
        result['places'] = {}
        place_queries = {
            'interest': '''SELECT i.sgg_cd, i.content_id AS place_id, c.content_nm AS place_name,
                GROUP_CONCAT(DISTINCT l.large_cat_cd ORDER BY l.large_cat_cd) AS large_category_codes,
                GROUP_CONCAT(DISTINCT l.large_cat_nm SEPARATOR ' · ') AS large_category,
                GROUP_CONCAT(DISTINCT s.small_cat_nm SEPARATOR ' · ') AS category_names,
                SUM(i.visitor_counts) AS total, COUNT(DISTINCT i.base_ym) AS observed_months
                FROM tourism_interest_counts i LEFT JOIN tourism_contents c ON c.content_id=i.content_id
                LEFT JOIN kto_small_categories s ON s.small_cat_cd=i.small_cat_cd
                LEFT JOIN kto_mid_categories m ON m.mid_cat_cd=s.mid_cat_cd
                LEFT JOIN kto_large_categories l ON l.large_cat_cd=m.large_cat_cd
                WHERE i.base_ym IN :months
                AND (:visitor_type='전체' OR (:visitor_type='외국인' AND i.language!='내국인')
                     OR (:visitor_type!='외국인' AND i.language='내국인'))
                GROUP BY i.sgg_cd, i.content_id, c.content_nm
                ORDER BY total DESC, i.content_id''',
            'navigation': '''SELECT n.sgg_cd, n.poi_id AS place_id, p.place_nm AS place_name,
                SUM(n.search_cnt) AS total, COUNT(DISTINCT n.base_ym) AS observed_months
                FROM navigation_search_counts n JOIN tourism_places p ON p.poi_id=n.poi_id
                WHERE n.base_ym IN :months AND n.audience_type=:audience AND p.place_type='관광지'
                GROUP BY n.sgg_cd, n.poi_id, p.place_nm ORDER BY total DESC, n.poi_id''',
        }
        for source, language_filter in [('interest_domestic', "i.language='내국인'"),
                                        ('interest_foreign', "i.language IN ('영어권','일본어','중간체','중번체')")]:
            place_queries[source] = f'''SELECT i.sgg_cd, i.content_id AS place_id, c.content_nm AS place_name,
                GROUP_CONCAT(DISTINCT l.large_cat_cd ORDER BY l.large_cat_cd) AS large_category_codes,
                GROUP_CONCAT(DISTINCT l.large_cat_nm SEPARATOR ' · ') AS large_category,
                GROUP_CONCAT(DISTINCT s.small_cat_nm SEPARATOR ' · ') AS category_names,
                SUM(i.visitor_counts) AS total, COUNT(DISTINCT i.base_ym) AS observed_months
                FROM tourism_interest_counts i LEFT JOIN tourism_contents c ON c.content_id=i.content_id
                LEFT JOIN kto_small_categories s ON s.small_cat_cd=i.small_cat_cd
                LEFT JOIN kto_mid_categories m ON m.mid_cat_cd=s.mid_cat_cd
                LEFT JOIN kto_large_categories l ON l.large_cat_cd=m.large_cat_cd
                WHERE i.base_ym IN :months AND {language_filter}
                GROUP BY i.sgg_cd, i.content_id, c.content_nm
                ORDER BY total DESC, i.content_id'''
        interest_records = {}
        for source, query in place_queries.items():
            for record in connection.execute(text(query).bindparams(bindparam('months', expanding=True)), params).mappings():
                places = result['places'].setdefault(record['sgg_cd'], {}).setdefault(source, [])
                if len(places) < 5:
                    places.append(dict(record))
                if source == 'interest':
                    interest_records.setdefault(record['sgg_cd'], []).append(dict(record))
        for code, records in interest_records.items():
            result['places'][code]['less_visible_interest'] = less_visible_places(records, result['places'][code], min(3, len(months)))
    result['facilities'] = facilities.get_facility_counts()
    return result
