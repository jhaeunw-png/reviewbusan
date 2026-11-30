import re

from repositories import sigungu


VISITOR_TYPES = ("전체", "내국인", "현지인", "외지인", "외국인")


def validate_period(start_ym, end_ym):
    for value in (start_ym, end_ym):
        if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", value):
            raise ValueError(400, "기간은 YYYY-MM 형식이어야 합니다.")
        if not 1901 <= int(value[:4]) <= 2100:
            raise ValueError(400, "조회 연도는 1901~2100 범위여야 합니다.")
    if start_ym > end_ym:
        raise ValueError(400, "시작월은 종료월보다 늦을 수 없습니다.")
    months = month_range(start_ym, end_ym)
    if len(months) > 120:
        raise ValueError(400, "한 번에 최대 120개월까지 조회할 수 있습니다.")
    return months


def month_range(start_ym, end_ym):
    start = int(start_ym[:4]) * 12 + int(start_ym[5:]) - 1
    end = int(end_ym[:4]) * 12 + int(end_ym[5:]) - 1
    return [f"{value // 12:04d}-{value % 12 + 1:02d}" for value in range(start, end + 1)]


def validate_region(sgg_cd, required=False):
    if sgg_cd is None and not required:
        return
    if not isinstance(sgg_cd, str) or not re.fullmatch(r"26[0-9]{3}", sgg_cd):
        raise ValueError(400, "부산 시군구 코드(5자리)를 입력해 주세요.")
    if not any(row["sgg_cd"] == sgg_cd for row in sigungu.get_sigungu("26")):
        raise ValueError(400, "존재하지 않는 부산 시군구 코드입니다.")


def validate_visitor_type(visitor_type):
    if visitor_type not in VISITOR_TYPES:
        raise ValueError(400, "방문자 유형은 전체, 내국인, 현지인, 외지인, 외국인 중 하나여야 합니다.")


def validate_limit(limit, maximum=100):
    if not isinstance(limit, int) or not 1 <= limit <= maximum:
        raise ValueError(400, f"조회 개수는 1~{maximum} 범위여야 합니다.")


def validate_filters(start_ym, end_ym, sgg_cd=None, visitor_type="전체"):
    months = validate_period(start_ym, end_ym)
    validate_visitor_type(visitor_type)
    validate_region(sgg_cd)
    return months


def previous_year(value):
    return f"{int(value[:4]) - 1:04d}{value[4:]}"
