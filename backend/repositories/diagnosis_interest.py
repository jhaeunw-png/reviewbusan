from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from db import engine


def get_interest_evidence(start_ym, end_ym, sgg_cd, visitor_type):
    # 언어권은 방문자 유형과 같지 않으므로 관심 콘텐츠는 언어권별로 구분합니다.
    audience = visitor_type if visitor_type in ('현지인', '외지인') else '전체'
    sources = {
        'tourism_interest': {
            'table': 'tourism_interest_counts',
            'scope': '언어권별 콘텐츠 조회 수(실제 관광지 방문 수 아님)',
            'condition': '',
            'query': '''
                SELECT f.content_id, MAX(c.content_nm) AS place_name, f.language,
                       SUM(f.visitor_counts) AS interest_count, COUNT(DISTINCT f.base_ym) AS observed_months
                FROM tourism_interest_counts f
                LEFT JOIN tourism_contents c ON c.content_id = f.content_id
                WHERE f.sgg_cd = :sgg_cd AND f.base_ym BETWEEN :start_ym AND :end_ym
                GROUP BY f.content_id, f.language ORDER BY interest_count DESC LIMIT 5
            ''',
        },
        'navigation_search': {
            'table': 'navigation_search_counts',
            'scope': f'{audience} · 수집된 상위 장소의 내비게이션 검색(지역 전체 검색 총량 아님)',
            'condition': ' AND audience_type = :audience',
            'query': '''
                SELECT f.poi_id, MAX(p.place_nm) AS place_name, MAX(p.place_type) AS place_type,
                       MAX(p.category_nm) AS category_name, SUM(f.search_cnt) AS search_count,
                       COUNT(DISTINCT f.base_ym) AS observed_months
                FROM navigation_search_counts f
                LEFT JOIN tourism_places p ON p.poi_id = f.poi_id
                WHERE f.sgg_cd = :sgg_cd AND f.base_ym BETWEEN :start_ym AND :end_ym
                    AND f.audience_type = :audience
                GROUP BY f.poi_id ORDER BY search_count DESC LIMIT 5
            ''',
        },
    }
    evidence = {}
    for name, source in sources.items():
        params = dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, audience=audience)
        try:
            with engine.connect() as connection:
                # 선택 기간 안에서 실제 수집된 최신 월을 기준으로 최대 12개월만 요약합니다.
                bounds = connection.execute(text(
                    f"SET STATEMENT max_statement_time=5 FOR SELECT MIN(base_ym) AS first_month, "
                    f"MAX(base_ym) AS last_month FROM {source['table']} "
                    f"WHERE sgg_cd=:sgg_cd AND base_ym BETWEEN :start_ym AND :end_ym{source['condition']}"
                ), params).mappings().one()
                if not bounds['last_month']:
                    evidence[name] = {'status': 'no_data', 'scope': source['scope'], 'top_places': []}
                    continue
                last = bounds['last_month']
                month_index = int(last[:4]) * 12 + int(last[5:]) - 12
                lower = f'{month_index // 12:04d}-{month_index % 12 + 1:02d}'
                params.update(start_ym=max(start_ym, bounds['first_month'], lower), end_ym=last)
                rows = connection.execute(text('SET STATEMENT max_statement_time=5 FOR ' + source['query']), params).mappings().all()
                evidence[name] = {'status': 'available', 'scope': source['scope'],
                                  'start_ym': params['start_ym'], 'end_ym': last,
                                  'top_places': [dict(row) for row in rows]}
        except SQLAlchemyError:
            evidence[name] = {'status': 'query_failed', 'scope': source['scope'], 'top_places': []}
    return evidence
