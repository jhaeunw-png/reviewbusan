from fastapi import Query

from controllers.errors import handle_service_error
from services import visitors


def get_demographics(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
):
    return handle_service_error(visitors.get_demographics, start_ym, end_ym, sgg_cd)


def get_visitor_nationalities(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
    limit: int = Query(default=10, description="조회 개수(1~100)"),
):
    return handle_service_error(visitors.get_visitor_nationalities, start_ym, end_ym, sgg_cd, limit)


def get_residences(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
    limit: int = Query(default=10, description="조회 개수(1~100)"),
):
    return handle_service_error(visitors.get_residences, start_ym, end_ym, sgg_cd, limit)
