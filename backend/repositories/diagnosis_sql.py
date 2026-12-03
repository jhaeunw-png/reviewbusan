from functools import lru_cache

from sqlalchemy import inspect, text
import sqlglot
from sqlglot import exp

from db import engine

TABLES = {
    'kto_large_categories': '관광 콘텐츠 대분류 코드·명칭. 자연·문화·음식·숙박 등을 구분.',
    'kto_mid_categories': '관광 콘텐츠 중분류. large_cat_cd로 대분류와 연결.',
    'kto_small_categories': '관광 콘텐츠 소분류. tourism_interest_counts.small_cat_cd와 연결해 식당·카페·섬 등 실제 장소 성격을 확인.',
    'sigungu': '부산 구·군 코드와 이름. sido_cd=26.',
    'visitor_type_counts': '월별 방문 수. 현지인/외지인/외국인. 내국인=현지인+외지인. 기간 합계는 순방문자가 아님.',
    'tourism_categories': '관광 업종 기준정보. 전체 행과 세부 업종을 동시에 합산하지 말 것.',
    'tourism_category_amounts': '외국인 신용카드 소비, 천원 단위. 전체 업종 행이 합계.',
    'domestic_tourism_category_amounts': '현지인/외지인 신용카드 소비, 천원 단위. 내국인은 두 유형 합산.',
    'residence_visitor_counts': '출발 지역별 방문 수. 해당 구군 출발을 제외해야 외부 방문 분포.',
    'stay_visitor_ratios': '월별 숙박방문자 비율, %. 여러 달은 평균하고 합산하지 말 것.',
    'visitor_stay_times': '월별 외지인 체류시간. 스키마에서 단위 확인 후 평균.',
    'public_transport_counts': '월별 교통 이용 인원. 주민 이용 포함. 관광객 전용 자료 아님.',
    'tourism_interest_counts': '지역 관광 관심/검색 자료. 방문 수와 별도 지표.',
    'tourism_contents': '관심 관광 콘텐츠 ID별 대표 명칭과 위치. tourism_interest_counts와 content_id로 연결.',
    'tourism_places': '관광지·맛집 POI 명칭·분류·소재 구군. navigation_search_counts와 poi_id로 연결. 시설 수는 현재 스냅샷.',
    'navigation_search_counts': '상위 순위에 수집된 장소의 내비게이션 검색 자료. 실제 방문 수나 지역 전체 검색 총량이 아님. 전체/현지인/외지인 중복 합산 금지.',
}


@lru_cache(maxsize=1)
def get_schema():
    inspector = inspect(engine)
    available = set(inspector.get_table_names())
    return {name: {'description': description, 'columns': [
        {'name': column['name'], 'type': str(column['type']), 'description': column.get('comment')}
        for column in inspector.get_columns(name)
    ]} for name, description in TABLES.items() if name in available}


def validate_sql(sql):
    if not isinstance(sql, str) or not sql.strip() or len(sql) > 12000:
        raise ValueError('SQL은 12,000자 이내여야 합니다.')
    try:
        statements = sqlglot.parse(sql, read='mysql')
    except sqlglot.errors.ParseError as error:
        raise ValueError('SQL 구문을 확인하세요.') from error
    if len(statements) != 1 or not isinstance(statements[0], exp.Query):
        raise ValueError('단일 SELECT 조회만 가능합니다.')
    query = statements[0]
    forbidden = {'Into', 'Lock', 'SessionParameter', 'Parameter', 'Command', 'Insert', 'Update', 'Delete',
                 'Create', 'Drop', 'Alter', 'Merge', 'Copy', 'Grant', 'Revoke', 'TruncateTable'}
    if any(type(node).__name__ in forbidden for node in query.walk()):
        raise ValueError('조회 외 동작이나 서버 변수는 사용할 수 없습니다.')
    ctes = {cte.alias_or_name.lower() for cte in query.find_all(exp.CTE)}
    for table in query.find_all(exp.Table):
        if table.db or table.catalog or table.name.lower() not in set(TABLES) | ctes:
            raise ValueError('허용된 관광 분석 테이블만 조회할 수 있습니다.')
    safe_functions = {'date_format', 'str_to_date', 'timestampdiff', 'datediff', 'date_add', 'date_sub'}
    for function in query.find_all(exp.Anonymous):
        if function.name.lower() not in safe_functions:
            raise ValueError(f'허용되지 않은 SQL 함수: {function.name}')
    limit = query.args.get('limit')
    if not limit or not isinstance(limit.expression, exp.Literal) or not limit.expression.is_int:
        query = query.limit(200)
    elif int(limit.expression.this) > 200 or int(limit.expression.this) < 1:
        query = query.limit(200)
    return query.sql(dialect='mysql')


def query_rows(sql):
    checked = validate_sql(sql)
    with engine.connect() as connection:
        try:
            connection.exec_driver_sql('START TRANSACTION READ ONLY')
            rows = connection.execute(text(f'SET STATEMENT max_statement_time=5 FOR {checked}')).mappings().all()
            return checked, [dict(row) for row in rows]
        finally:
            connection.rollback()
