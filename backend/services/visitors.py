from repositories import visitors
from services.validation import validate_filters, validate_limit
from services.responses import period_response


def get_demographics(start_ym, end_ym, sgg_cd=None):
    validate_filters(start_ym, end_ym, sgg_cd)
    rows = visitors.get_demographics(start_ym, end_ym, sgg_cd)
    total = sum(row["visitor_count"] for row in rows)
    for row in rows:
        row["share_pct"] = round(row["visitor_count"] / total * 100, 2) if total else None
    return period_response(start_ym, end_ym, sgg_cd, rows, total_visitor_count=total if rows else None,
                     source="age_gender_visitor_counts", unit="명")


def get_visitor_nationalities(start_ym, end_ym, sgg_cd=None, limit=10):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    return period_response(start_ym, end_ym, sgg_cd,
                     visitors.get_visitor_nationalities(start_ym, end_ym, sgg_cd, limit), unit="명")


def get_residences(start_ym, end_ym, sgg_cd=None, limit=10):
    validate_limit(limit)
    validate_filters(start_ym, end_ym, sgg_cd)
    return period_response(start_ym, end_ym, sgg_cd, visitors.get_residences(start_ym, end_ym, sgg_cd, limit), unit="명")
