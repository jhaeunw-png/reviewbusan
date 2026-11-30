from repositories import spending
from services.validation import validate_filters, validate_limit
from services.responses import period_response


def get_industry_spending(start_ym, end_ym, sgg_cd=None):
    validate_filters(start_ym, end_ym, sgg_cd)
    result = spending.get_industry_spending(start_ym, end_ym, sgg_cd)
    total = result["total_spend_amt"]
    for row in result["industries"]:
        row["share_pct"] = round(row["spend_amt"] / total * 100, 2) if total else None
    return {"filters": dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd),
            "unit": "원자료 단위", **result}


def get_spending_nationalities(start_ym, end_ym, sgg_cd=None, limit=10):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    return period_response(start_ym, end_ym, sgg_cd,
                     spending.get_spending_nationalities(start_ym, end_ym, sgg_cd, limit), unit="원자료 단위")
