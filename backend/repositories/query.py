from sqlalchemy import text

from db import get_connection


def fetch_all(query, params):
    with get_connection() as connection:
        return [dict(row) for row in connection.execute(text(query), params).mappings()]
