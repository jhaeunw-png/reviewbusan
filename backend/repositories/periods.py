from sqlalchemy import text

from db import get_connection


def get_periods():
    # Fixed SQL identifiers, never taken from a request.
    tables = (
        "visitor_type_counts", "tourism_category_amounts", "domestic_tourism_category_amounts", "age_gender_visitor_counts",
        "nationality_visitor_counts", "nationality_amounts", "public_transport_counts",
        "tourism_interest_counts", "navigation_search_counts", "visitor_stay_times",
        "stay_visitor_ratios",
    )
    result = {}
    with get_connection() as connection:
        for table in tables:
            rows = connection.execute(text(f"""
                SELECT DISTINCT t.base_ym FROM {table} t
                JOIN sigungu s ON s.sgg_cd = CONVERT(t.sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci AND s.sido_cd = '26'
                ORDER BY t.base_ym
            """)).scalars().all()
            result[table] = {"start_ym": rows[0] if rows else None,
                             "end_ym": rows[-1] if rows else None, "months": rows}
    return result
