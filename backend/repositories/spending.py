from repositories.query import fetch_all


def get_industry_spending(start_ym, end_ym, sgg_cd):
    params = dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd)
    rows = fetch_all("""
        SELECT c.industry_id, c.industry_nm, SUM(a.spend_amt) AS spend_amt
        FROM tourism_category_amounts a
        JOIN tourism_categories c ON c.industry_id = a.industry_id
        JOIN sigungu s ON s.sgg_cd = a.sgg_cd AND s.sido_cd = '26'
        WHERE a.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR a.sgg_cd = :sgg_cd)
        GROUP BY c.industry_id, c.industry_nm ORDER BY spend_amt DESC, c.industry_id
    """, params)
    total = next((row["spend_amt"] for row in rows if row["industry_nm"] == "전체"), None)
    return {"total_spend_amt": total, "industries": [row for row in rows if row["industry_nm"] != "전체"]}


def get_spending_nationalities(start_ym, end_ym, sgg_cd, limit):
    return fetch_all("""
        SELECT n.nationality_id, n.nationality_cd, n.nationality_nm, SUM(a.spend_amt) AS spend_amt
        FROM nationality_amounts a
        JOIN nationalities n ON n.nationality_id = a.nationality_id
        JOIN sigungu s ON s.sgg_cd = a.sgg_cd AND s.sido_cd = '26'
        WHERE a.base_ym BETWEEN :start_ym AND :end_ym
          AND (:sgg_cd IS NULL OR a.sgg_cd = :sgg_cd)
        GROUP BY n.nationality_id, n.nationality_cd, n.nationality_nm
        ORDER BY spend_amt DESC, n.nationality_id LIMIT :limit
    """, dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, limit=limit))
