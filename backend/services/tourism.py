from repositories import tourism
from services.validation import validate_filters, validate_limit
from services.responses import period_response

LANGUAGES = ("내국인", "영어권", "일본어", "중간체", "중번체")


def get_foreign_interests(start_ym, end_ym, sgg_cd=None, limit=100):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    return period_response(start_ym, end_ym, sgg_cd,
                           tourism.get_foreign_interests(start_ym, end_ym, sgg_cd, limit),
                           scope="외국어권 콘텐츠 조회 합계", unit="콘텐츠 조회 수")


def get_interests(start_ym, end_ym, sgg_cd=None, language=None, limit=10):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    if language is not None and language not in LANGUAGES:
        raise ValueError(400, "지원하지 않는 언어권입니다.")
    return period_response(start_ym, end_ym, sgg_cd,
                     tourism.get_interests(start_ym, end_ym, sgg_cd, language, limit), language=language, unit="콘텐츠 방문 수")


def get_navigation(start_ym, end_ym, sgg_cd=None, audience_type="전체", place_type=None, limit=10):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    if audience_type not in ("전체", "현지인", "외지인"):
        raise ValueError(400, "검색 대상은 전체, 현지인, 외지인 중 하나여야 합니다.")
    if place_type not in (None, "관광지", "맛집"):
        raise ValueError(400, "장소 유형은 관광지 또는 맛집이어야 합니다.")
    return period_response(start_ym, end_ym, sgg_cd,
                     tourism.get_navigation(start_ym, end_ym, sgg_cd, audience_type, place_type, limit),
                     audience_type=audience_type, place_type=place_type, unit="검색 건수")
