from fastapi import Query

from controllers.errors import handle_service_error
from services import tourism


def get_foreign_interests(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드. 생략 시 부산 전체"),
    limit: int = Query(default=100, description="조회 개수(1~100)"),
):
    return handle_service_error(tourism.get_foreign_interests, start_ym, end_ym, sgg_cd, limit)


def get_interests(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
    language: str | None = Query(default=None, description="내국인 / 영어권 / 일본어 / 중간체 / 중번체"),
    limit: int = Query(default=10, description="조회 개수(1~100)"),
):
    return handle_service_error(tourism.get_interests, start_ym, end_ym, sgg_cd, language, limit)


def get_navigation(
    start_ym: str = Query(description="시작월(YYYY-MM)"),
    end_ym: str = Query(description="종료월(YYYY-MM)"),
    sgg_cd: str | None = Query(default=None, description="부산 시군구 코드"),
    audience_type: str = Query(default="전체", description="전체 / 현지인 / 외지인"),
    place_type: str | None = Query(default=None, description="관광지 / 맛집"),
    limit: int = Query(default=10, description="조회 개수(1~100)"),
):
    return handle_service_error(tourism.get_navigation, start_ym, end_ym, sgg_cd, audience_type, place_type, limit)
