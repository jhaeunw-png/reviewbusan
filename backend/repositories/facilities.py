from sqlalchemy import text

from db import get_connection


def get_facility_counts():
    queries = {
        "tourism_resource_count": """
            SELECT sgg_cd, COUNT(*) AS total FROM tourism_places
            WHERE place_type = '관광지' GROUP BY sgg_cd
        """,
        "restaurant_count": """
            SELECT sgg_cd, COUNT(DISTINCT COALESCE(NULLIF(license_no, ''),
                   CONCAT('row:', restaurant_id))) AS total
            FROM restaurants WHERE status_nm = '영업/정상' GROUP BY sgg_cd
        """,
        "stay_count": """
            SELECT sgg_cd, COUNT(DISTINCT COALESCE(NULLIF(license_no, ''),
                   CONCAT(source_type, ':', source_row_no))) AS total
            FROM stays WHERE status_nm = '영업/정상' GROUP BY sgg_cd
        """,
    }
    with get_connection() as connection:
        return {
            name: {row["sgg_cd"]: int(row["total"]) for row in connection.execute(text(query)).mappings()}
            for name, query in queries.items()
        }
