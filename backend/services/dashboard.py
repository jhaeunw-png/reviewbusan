from repositories import dashboard, periods, sigungu
from repositories import facilities as facility_repository
from services.validation import previous_year, validate_filters, validate_limit


METRICS = ("visitor_count", "spend_amt", "tourism_resource_count", "restaurant_count", "stay_count", "transport_use_count")


def _sum_observed(rows):
    values = [row["observed_total"] for row in rows if row["observed_total"] is not None]
    return int(sum(values)) if values else None


def _collected_value(row, metric):
    if row[metric] is not None:
        return row[metric]
    coverage_key = {"visitor_count": "visitors", "spend_amt": "spending"}.get(metric)
    return row.get("coverage", {}).get(coverage_key, {}).get("observed_total") if coverage_key else None


def _metrics(facts, months, district_count, visitor_type):
    type_count = {"전체": 3, "내국인": 2}.get(visitor_type, 1)
    expected = len(months) * district_count
    visitors = facts["visitors"]
    spending = facts["spending"]
    observed_visitors = sum(row["observed_count"] for row in visitors)
    observed_spending = sum(row["observed_count"] for row in spending)
    visitor_total = _sum_observed(visitors)
    spend_total = _sum_observed(spending)
    return {
        "visitor_count": visitor_total if observed_visitors == expected * type_count else None,
        "spend_amt": spend_total if observed_spending == expected * type_count else None,
        "transport_use_count": _sum_observed(facts["transport"]),
        "coverage": {
            "visitors": {"observed": observed_visitors, "expected": expected * type_count,
                         "observed_total": visitor_total},
            "spending": {"observed": observed_spending, "expected": expected * type_count, "observed_total": spend_total},
            "transport": {"observed_district_months": len(facts["transport"]), "expected_district_months": expected},
        },
    }


def _metadata(start_ym, end_ym, sgg_cd, visitor_type):
    return {
        "filters": dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd, visitor_type=visitor_type),
        "units": {"visitor_count": "명(월별 누적, 순방문자 아님)", "spend_amt": "천원", "transport_use_count": "이용 인원", "facilities": "개소"},
        "spend_scope": visitor_type,
        "facility_scope": "현재 시설 스냅샷(연도별 이력 아님)",
    }


def _change(current, previous):
    if current is None or previous is None or previous == 0:
        return None
    return round((current - previous) / previous * 100, 2)


def _year_comparison(current_rows, previous_rows):
    # Compare each year's collected total independently; missing months are skipped.
    current_total = _sum_observed(current_rows)
    previous_total = _sum_observed(previous_rows)
    current_months = sorted({row['base_ym'] for row in current_rows if row['observed_total'] is not None})
    previous_months = sorted({row['base_ym'] for row in previous_rows if row['observed_total'] is not None})
    return {
        'basis': 'collected_year_totals',
        'months': current_months,
        'previous_months': previous_months,
        'current_total': current_total,
        'previous_total': previous_total,
        'change_pct': _change(current_total, previous_total),
    }


def get_periods():
    return periods.get_periods()


def get_summary(start_ym, end_ym, sgg_cd=None, visitor_type="전체"):
    months = validate_filters(start_ym, end_ym, sgg_cd, visitor_type)
    regions = sigungu.get_sigungu("26")
    codes = [sgg_cd] if sgg_cd else [r["sgg_cd"] for r in regions]
    current_facts = dashboard.get_monthly_facts(start_ym, end_ym, sgg_cd, visitor_type)
    current = _metrics(current_facts, months, len(codes), visitor_type)
    prev_start, prev_end = previous_year(start_ym), previous_year(end_ym)
    previous_facts = dashboard.get_monthly_facts(prev_start, prev_end, sgg_cd, visitor_type)
    previous = _metrics(previous_facts, months, len(codes), visitor_type)
    comparisons = {
        'visitor_count': _year_comparison(current_facts['visitors'], previous_facts['visitors']),
        'spend_amt': _year_comparison(current_facts['spending'], previous_facts['spending']),
        'transport_use_count': _year_comparison(current_facts['transport'], previous_facts['transport']),
    }
    facilities = facility_repository.get_facility_counts()
    current.update({name: sum(values.get(code, 0) for code in codes) for name, values in facilities.items()})
    return {
        **_metadata(start_ym, end_ym, sgg_cd, visitor_type),
        "metrics": current,
        "previous_period": {"start_ym": prev_start, "end_ym": prev_end, "metrics": previous},
        "comparisons": comparisons,
        "year_over_year_pct": {key: value["change_pct"] for key, value in comparisons.items()},
    }


def get_districts(start_ym, end_ym, visitor_type="전체"):
    months = validate_filters(start_ym, end_ym, visitor_type=visitor_type)
    regions = sigungu.get_sigungu("26")
    facts = dashboard.get_monthly_facts(start_ym, end_ym, visitor_type=visitor_type)
    facilities = facility_repository.get_facility_counts()
    result = []
    for region in regions:
        code = region["sgg_cd"]
        local_facts = {name: [r for r in rows if r["sgg_cd"] == code] for name, rows in facts.items()}
        metrics = _metrics(local_facts, months, 1, visitor_type)
        metrics.update({name: values.get(code, 0) for name, values in facilities.items()})
        result.append({**region, **metrics})
    return {**_metadata(start_ym, end_ym, None, visitor_type), "districts": result}


def get_rankings(start_ym, end_ym, visitor_type="전체", metric="visitor_count", limit=5):
    validate_limit(limit, 16)
    if metric not in METRICS:
        raise ValueError(400, "지원하지 않는 순위 지표입니다.")
    result = get_districts(start_ym, end_ym, visitor_type)
    rows = result.pop("districts")
    for row in rows:
        row[metric] = _collected_value(row, metric)
    rows.sort(key=lambda row: (row[metric] is None, -(row[metric] or 0), row["sgg_cd"]))
    # Unknown totals have no rank; equal values receive the same competition rank.
    last_value, last_rank = None, None
    for index, row in enumerate(rows, 1):
        value = row[metric]
        if value is not None and value != last_value:
            last_rank = index
        row["rank"] = last_rank if value is not None else None
        last_value = value
    total = sum(row[metric] for row in rows if row[metric] is not None)
    return {**result, "metric": metric, "aggregation": "collected_period_total",
            "total_metric_value": total, "rankings": rows[:limit]}


def get_trends(start_ym, end_ym, sgg_cd=None, visitor_type="전체", interval="month"):
    months = validate_filters(start_ym, end_ym, sgg_cd, visitor_type)
    if interval not in ("month", "year"):
        raise ValueError(400, "집계 단위는 month 또는 year여야 합니다.")
    count = 1 if sgg_cd else len(sigungu.get_sigungu("26"))
    facts = dashboard.get_monthly_facts(start_ym, end_ym, sgg_cd, visitor_type)
    groups = {}
    for month in months:
        groups.setdefault(month if interval == "month" else month[:4], []).append(month)
    points = []
    for period, group in groups.items():
        subset = {name: [r for r in rows if r["base_ym"] in group] for name, rows in facts.items()}
        points.append({"period": period, **_metrics(subset, group, count, visitor_type)})
    return {**_metadata(start_ym, end_ym, sgg_cd, visitor_type), "interval": interval, "points": points}


def get_comparison(start_ym, end_ym, sgg_cd, visitor_type="전체"):
    validate_filters(start_ym, end_ym, sgg_cd, visitor_type)
    if sgg_cd is None:
        raise ValueError(400, "비교할 시군구 코드를 입력해 주세요.")
    result = get_districts(start_ym, end_ym, visitor_type)
    rows = result.pop("districts")
    for row in rows:
        for metric in METRICS:
            row[metric] = _collected_value(row, metric)
    selected = next(row for row in rows if row["sgg_cd"] == sgg_cd)
    averages, gaps, sample_sizes = {}, {}, {}
    for metric in METRICS:
        values = [row[metric] for row in rows if row[metric] is not None]
        average = sum(values) / len(values) if values else None
        averages[metric] = round(average, 2) if average is not None else None
        sample_sizes[metric] = len(values)
        gaps[metric] = _change(selected[metric], average)
    priorities = sorted(
        [{"metric": key, "gap_pct": value} for key, value in gaps.items() if value is not None and value < 0],
        key=lambda row: row["gap_pct"],
    )
    result["filters"]["sgg_cd"] = sgg_cd
    return {**result, "aggregation": "collected_period_total", "selected": selected, "busan_average": averages,
            "average_sample_size": sample_sizes, "gap_pct": gaps, "improvement_priorities": priorities}
