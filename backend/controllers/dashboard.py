from fastapi import Query

from controllers.errors import handle_service_error
from services import dashboard


def get_periods():
    return handle_service_error(dashboard.get_periods)


def get_summary(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드. 생략 시 부산 전체"),
    visitor_type: str = Query(default="전체", description="전체 / 내국인 / 현지인 / 외지인 / 외국인"),
):
    return handle_service_error(dashboard.get_summary, start_ym, end_ym, sgg_cd, visitor_type)


def get_districts(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    visitor_type: str = Query(default="전체", description="방문자 유형"),
):
    return handle_service_error(dashboard.get_districts, start_ym, end_ym, visitor_type)


def get_rankings(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    visitor_type: str = Query(default="전체", description="방문자 유형"),
    metric: str = Query(default="visitor_count", description="visitor_count / spend_amt / tourism_resource_count / restaurant_count / stay_count / transport_use_count"),
    limit: int = Query(default=5, description="조회 개수(1~16)"),
):
    return handle_service_error(dashboard.get_rankings, start_ym, end_ym, visitor_type, metric, limit)


def get_trends(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
    visitor_type: str = Query(default="전체", description="방문자 유형"),
    interval: str = Query(default="month", description="month / year"),
):
    return handle_service_error(dashboard.get_trends, start_ym, end_ym, sgg_cd, visitor_type, interval)


def get_comparison(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str = Query(description="비교할 부산 시군구 코드"),
    visitor_type: str = Query(default="전체", description="방문자 유형"),
):
    return handle_service_error(dashboard.get_comparison, start_ym, end_ym, sgg_cd, visitor_type)
