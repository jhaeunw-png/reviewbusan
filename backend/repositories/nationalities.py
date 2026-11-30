from repositories.query import fetch_all


def get_nationalities():
    return fetch_all("SELECT nationality_id, nationality_cd, nationality_nm FROM nationalities ORDER BY nationality_nm", {})
