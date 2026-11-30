from services import visitors, tourism

from repositories import sidos, sigungu


def get_sigungu(sido_cd=None):
    if sido_cd is not None and not sidos.sido_exists(sido_cd):
        raise ValueError(400, "존재하지 않는 시도 코드입니다.")
    return sigungu.get_sigungu(sido_cd)


def get_visit_patterns(start_ym, end_ym, sgg_cd):
    if sgg_cd is None:
        raise ValueError(400, "시군구 코드를 입력해 주세요.")
    demographics = visitors.get_demographics(start_ym, end_ym, sgg_cd)
    return {"filters": demographics["filters"], "demographics": demographics["data"],
            "interests": tourism.get_interests(start_ym, end_ym, sgg_cd)["data"]}
