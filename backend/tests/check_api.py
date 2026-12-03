"""Run from backend: python tests/check_api.py [--live]. No database writes."""
import json
import sys
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from controllers.errors import handle_service_error
from main import app
from services import dashboard
from services.validation import month_range, validate_period


def check_validation():
    assert month_range("2024-12", "2025-02") == ["2024-12", "2025-01", "2025-02"]
    for start, end in [("2025-13", "2025-12"), ("2025-02", "2025-01"),
                       ("2025-1", "2025-02"), ("1900-01", "1900-02"),
                       ("2010-01", "2025-12")]:
        try:
            validate_period(start, end)
        except ValueError as error:
            assert error.args[0] == 400
        else:
            raise AssertionError((start, end))


def check_missing_data():
    facts = {
        "visitors": [{"observed_total": 120, "observed_count": 2}],
        "spending": [{"observed_total": 0, "observed_count": 3}],
        "transport": [],
    }
    result = dashboard._metrics(facts, ["2025-01"], 1, "전체")
    assert result["visitor_count"] is None  # One visitor type is not collected.
    assert result["coverage"]["visitors"]["observed_total"] == 120
    assert result["spend_amt"] == 0  # Collected zero is not missing data.
    facts['spending'][0]['observed_count'] = 2
    assert dashboard._metrics(facts, ['2025-01'], 1, '전체')['spend_amt'] is None
    assert dashboard._metrics(facts, ['2025-01'], 1, '내국인')['spend_amt'] == 0
    facts['spending'][0]['observed_count'] = 3
    assert result["transport_use_count"] is None
    facts["visitors"][0]["observed_count"] = 3
    assert dashboard._metrics(facts, ["2025-01"], 1, "전체")["visitor_count"] == 120
    empty = dashboard._metrics({"visitors": [], "spending": [], "transport": []}, ["2025-01"], 1, "外")
    assert empty["visitor_count"] is None and empty["spend_amt"] is None
    assert dashboard._collected_value({'visitor_count': None, 'coverage': {'visitors': {'observed_total': 120}}}, 'visitor_count') == 120
    assert dashboard._collected_value({'visitor_count': 0, 'coverage': {'visitors': {'observed_total': 120}}}, 'visitor_count') == 0
    assert dashboard._collected_value({'visitor_count': None}, 'visitor_count') is None
    assert dashboard._change(1, 0) is None
    assert dashboard._change(0, 100) == -100


def check_ranking_and_comparison():
    rows = [dict(sgg_cd=code, **{metric: value for metric in dashboard.METRICS})
            for code, value in [("26110", 20), ("26140", 20), ("26170", 10), ("26200", None)]]
    with patch.object(dashboard, "get_districts", return_value={"filters": {}, "districts": rows}):
        result = dashboard.get_rankings("2025-01", "2025-01", limit=4)
        assert [row["rank"] for row in result["rankings"]] == [1, 1, 3, None]
    with patch.object(dashboard, "validate_filters"), patch.object(
        dashboard, "get_districts", return_value={"filters": {}, "districts": rows}
    ):
        result = dashboard.get_comparison("2025-01", "2025-01", "26170")
        assert result["average_sample_size"]["visitor_count"] == 3
        assert result["gap_pct"]["visitor_count"] == -40


def check_partial_year_comparison():
    current = [{'base_ym': month, 'observed_total': value, 'observed_count': 3}
               for month, value in [('2026-01', 100), ('2026-02', 200)]]
    previous = [{'base_ym': month, 'observed_total': value, 'observed_count': 3}
                for month, value in [('2025-01', 80), ('2025-02', 100), ('2025-12', 5000)]]
    result = dashboard._year_comparison(current, previous)
    assert result['months'] == ['2026-01', '2026-02']
    assert result['previous_months'] == ['2025-01', '2025-02', '2025-12']
    assert result['current_total'] == 300 and result['previous_total'] == 5180
    assert result['change_pct'] == -94.21
    # Missing months in either year do not shorten the other year's total.
    assert dashboard._year_comparison(current, previous[:1])['change_pct'] == 275
    current[1]['observed_count'] = 2
    assert dashboard._year_comparison(current, previous)['current_total'] == 300
    assert dashboard._year_comparison(current, [])['change_pct'] is None
    assert dashboard._year_comparison([], previous)['change_pct'] is None
    assert dashboard._year_comparison(current, [{'base_ym': '2025-01', 'observed_total': 0}])['change_pct'] is None


def check_responses():
    response = handle_service_error(lambda: {"integer": Decimal("12345678901234567"), "decimal": Decimal("12.25")})
    assert isinstance(response, JSONResponse)
    assert json.loads(response.body) == {"integer": 12345678901234567, "decimal": 12.25}
    client = TestClient(app)
    params = {"start_ym": "2025-01", "end_ym": "2025-12"}
    for path, extra in [
        ("/api/dashboard/summary", {"start_ym": "2025-13"}),
        ("/api/dashboard/summary", {"visitor_type": "invalid"}),
        ("/api/dashboard/summary", {"sgg_cd": "26110' OR 1=1"}),
        ("/api/dashboard/rankings", {"metric": "DROP TABLE sigungu"}),
        ("/api/dashboard/rankings", {"limit": 17}),
        ("/api/dashboard/trends", {"interval": "day"}),
        ("/api/tourism/interests", {"language": "invalid"}),
        ("/api/tourism/navigation", {"audience_type": "invalid"}),
        ("/api/tourism/navigation", {"place_type": "invalid"}),
    ]:
        result = client.get(path, params={**params, **extra})
        assert result.status_code == 400, (path, result.text)
        assert result.json()["code"] == 400
    assert client.get("/api/dashboard/summary").status_code == 422
    with patch("repositories.sigungu.get_sigungu", return_value=[]):
        assert client.get("/api/dashboard/summary", params={**params, "sgg_cd": "26999"}).status_code == 400
    error = OperationalError("SELECT 1", {}, Exception("private-db-details"))
    with patch("repositories.dashboard.get_monthly_facts", side_effect=error), patch(
        "repositories.sigungu.get_sigungu", return_value=[{"sgg_cd": "26110"}]
    ):
        result = client.get("/api/dashboard/summary", params=params)
        assert result.status_code == 503
        assert "private-db-details" not in result.text


def check_live():
    from db import get_connection

    client = TestClient(app)
    params = {"start_ym": "2025-01", "end_ym": "2025-12"}
    paths = ["dashboard/summary", "dashboard/districts", "dashboard/rankings", "dashboard/trends",
             "dashboard/comparison", "visitors/demographics", "visitors/nationalities", "visitors/residences",
             "spending/industries", "spending/nationalities", "tourism/interests", "tourism/navigation",
             "tourism/stay-metrics", "sigungu/visit-patterns"]
    for path in paths:
        result = client.get(f"/api/{path}", params={**params, "sgg_cd": "26320"})
        assert result.status_code == 200, (path, result.text)
    for path in ["dashboard/periods", "nationalities", "tourism-categories", "sidos", "sigungu", "health"]:
        assert client.get(f"/api/{path}").status_code == 200, path
    districts = client.get("/api/dashboard/districts", params=params).json()["districts"]
    assert len(districts) == 16
    summary = client.get("/api/dashboard/summary", params=params).json()["metrics"]
    assert summary["visitor_count"] == sum(row["visitor_count"] for row in districts)
    assert summary["spend_amt"] == sum(row["spend_amt"] for row in districts)
    with get_connection() as connection:
        expected_spend = connection.execute(text("""
            SELECT SUM(a.spend_amt) FROM tourism_category_amounts a
            JOIN tourism_categories c ON c.industry_id = a.industry_id
            JOIN sigungu s ON s.sgg_cd = a.sgg_cd
            WHERE a.base_ym BETWEEN :start_ym AND :end_ym
              AND c.industry_nm = '전체' AND s.sido_cd = '26'
        """), params).scalar_one()
        domestic_spend = connection.execute(text("""
            SELECT SUM(a.spend_amt) FROM domestic_tourism_category_amounts a
            JOIN tourism_categories c ON c.industry_id = a.industry_id
            JOIN sigungu s ON s.sgg_cd = CONVERT(a.sgg_cd USING utf8mb4) COLLATE utf8mb4_unicode_ci
            WHERE a.base_ym BETWEEN :start_ym AND :end_ym
              AND c.industry_nm = '전체' AND s.sido_cd = '26'
        """), params).scalar_one()
    assert summary["spend_amt"] == expected_spend + domestic_spend  # Each source's total category only.
    missing = client.get("/api/dashboard/trends", params={"start_ym": "2099-01", "end_ym": "2099-03"}).json()
    assert len(missing["points"]) == 3
    assert all(point["visitor_count"] is None and point["spend_amt"] is None for point in missing["points"])
    industries = client.get("/api/spending/industries", params=params).json()
    assert industries["total_spend_amt"] == expected_spend
    assert all(row["industry_nm"] != "전체" for row in industries["industries"])
    print("Live checks passed: 20 endpoints, district totals, SQL totals and missing periods.")


if __name__ == "__main__":
    check_validation()
    check_missing_data()
    check_ranking_and_comparison()
    check_partial_year_comparison()
    check_responses()
    print("Validation, missing-data, ranking, comparison and JSONResponse checks passed.")
    if "--live" in sys.argv:
        check_live()
