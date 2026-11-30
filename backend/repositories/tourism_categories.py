from repositories.query import fetch_all


def get_categories():
    return fetch_all("SELECT industry_id, industry_nm FROM tourism_categories WHERE industry_nm <> '전체' ORDER BY industry_id", {})
