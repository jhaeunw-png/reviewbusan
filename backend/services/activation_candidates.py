from math import isfinite
from itertools import product
from statistics import median

from repositories import activation_candidates
from services import clusters

RULE_VERSION = 'activation-screening-v5'
STATUS_LABELS = {'active': '이미 활성화', 'candidate': '관광 잠재 후보', 'other': '그 외'}


def _number(value):
    return float(value) if value is not None and isfinite(float(value)) else None


def _quantile(values, fraction):
    values = sorted(value for value in values if value is not None)
    if not values:
        return None
    position = (len(values) - 1) * fraction
    lower = int(position)
    return values[lower] + (values[min(lower + 1, len(values) - 1)] - values[lower]) * (position - lower)


def _average(source, code, field='total'):
    row = source.get(code)
    return _number(row.get(field)) / row['observed_months'] if row and row['observed_months'] and row.get(field) is not None else None


def classify(analysis, evidence):
    rows = []
    for point in analysis['points']:
        code = point['sgg_cd']
        visitors = evidence['visitors'].get(code)
        selected_ratio = (float(visitors['selected_external']) / float(visitors['total']) * 100
                          if visitors and visitors['total'] else None)
        spending = evidence['spending'].get(code)
        conversion = (float(spending['total']) / float(spending['matched_external_visits'])
                      if spending and spending.get('matched_external_visits') else None)
        selected_conversion = (float(spending['selected_total']) / float(spending['matched_selected_visits'])
                               if spending and spending.get('selected_total') is not None and spending.get('matched_selected_visits') else None)
        rows.append({
            'sgg_cd': code, 'sgg_nm': point['sgg_nm'], 'cluster': point['cluster'],
            'metrics': {**point['features'], 'restaurant_count': evidence['facilities']['restaurant_count'].get(code, 0),
                        'external_monthly': _average(evidence['visitors'], code, 'external'),
                        'selected_external_monthly': _average(evidence['visitors'], code, 'selected_external'),
                        'external_ratio_pct': selected_ratio, 'external_spending_monthly': _average(evidence['spending'], code),
                        'external_spend_per_visit': conversion,
                        'selected_spend_per_visit': selected_conversion,
                        'interest_monthly': _average(evidence['interest'], code),
                        'navigation_monthly': _average(evidence['navigation'], code)},
            'coverage': {name: evidence[name].get(code, {}).get('observed_months', 0)
                         for name in ('visitors', 'spending', 'interest', 'navigation')},
            'places': evidence.get('places', {}).get(code, {}),
        })
    keys = ['external_monthly', 'selected_external_monthly', 'external_ratio_pct', 'external_spending_monthly', 'external_spend_per_visit', 'selected_spend_per_visit',
            'stay_ratio_pct', 'tourism_resource_count', 'interest_monthly', 'navigation_monthly']
    thresholds = {key: {'median': _quantile([row['metrics'][key] for row in rows], .5),
                        'upper_quartile': _quantile([row['metrics'][key] for row in rows], .75)} for key in keys}

    def at_least(row, key, level='median'):
        value, threshold = row['metrics'][key], thresholds[key][level]
        return value is not None and threshold is not None and value > 0 and value >= threshold

    for row in rows:
        metrics = row['metrics']
        peers = [other for other in rows if other['cluster'] == row['cluster']]
        if len(peers) < 3:
            peers, basis = rows, '부산 구·군 중앙값'
        else:
            basis = f"군집 {row['cluster']} 중앙값"
        gaps = []
        references = {key: thresholds[key]['median'] for key in ('stay_ratio_pct', 'external_spend_per_visit')}
        active_infrastructure_gap = False
        for key, label in [('stay_ratio_pct', '숙박자 비율'), ('stay_count', '숙박업소 수'),
                           ('restaurant_count', '음식점 수'), ('transport_count', '대중교통 이용 규모'),
                           ('selected_spend_per_visit', '선택 대상 소비/방문 수')]:
            values = [_number(peer['metrics'].get(key)) for peer in peers]
            peer_reference = median(value for value in values if value is not None) if any(value is not None for value in values) else None
            city_values = [_number(other['metrics'].get(key)) for other in rows]
            city_reference = median(value for value in city_values if value is not None) if any(value is not None for value in city_values) else None
            if key in ('stay_ratio_pct', 'stay_count', 'restaurant_count') and city_reference and _number(metrics.get(key)) is not None \
                    and float(metrics[key]) < city_reference * .8:
                active_infrastructure_gap = True
            reference = max(value for value in (peer_reference, city_reference) if value is not None) if any(value is not None for value in (peer_reference, city_reference)) else None
            reference_basis = '부산 구·군 중앙값' if city_reference is not None and city_reference == reference else basis
            value = _number(metrics.get(key))
            if value is not None and reference and value < reference * .8:
                gaps.append({'metric': key, 'label': label, 'value': value, 'reference': reference,
                             'comparison_basis': reference_basis, 'gap_pct': round((value / reference - 1) * 100, 1)})
        active_checks = [
            {'key': 'external_volume', 'label': '외부 방문 규모 상위 25%',
             'value': metrics['external_monthly'], 'reference': thresholds['external_monthly']['upper_quartile'],
             'passed': at_least(row, 'external_monthly', 'upper_quartile') and metrics['external_monthly'] > thresholds['external_monthly']['median']},
            {'key': 'external_spending', 'label': '외부 관광소비 상위 25%',
             'value': metrics['external_spending_monthly'], 'reference': thresholds['external_spending_monthly']['upper_quartile'],
             'passed': at_least(row, 'external_spending_monthly', 'upper_quartile') and metrics['external_spending_monthly'] > thresholds['external_spending_monthly']['median']},
            {'key': 'conversion', 'label': '외부 소비/방문 수가 부산 중앙값 이상',
             'value': metrics['external_spend_per_visit'], 'reference': references['external_spend_per_visit'],
             'passed': metrics['external_spend_per_visit'] is not None and references['external_spend_per_visit'] is not None
                       and metrics['external_spend_per_visit'] >= references['external_spend_per_visit']},
            {'key': 'stay', 'label': '숙박자 비율이 부산 중앙값 이상',
             'value': metrics['stay_ratio_pct'], 'reference': references['stay_ratio_pct'],
             'passed': metrics['stay_ratio_pct'] is not None and references['stay_ratio_pct'] is not None
                       and metrics['stay_ratio_pct'] >= references['stay_ratio_pct']},
            {'key': 'no_material_gap', 'label': '부산 중앙값보다 20% 이상 낮은 체류·편의 지표 없음', 'passed': not active_infrastructure_gap},
            {'key': 'complete_data', 'label': '공통 분석 월의 방문·외부 소비 자료 완비',
             'passed': row['coverage']['visitors'] == len(analysis['months']) and row['coverage']['spending'] == len(analysis['months'])},
        ]
        active = all(check['passed'] for check in active_checks)
        inflow = metrics['external_ratio_pct']
        low_inflow = inflow is not None and thresholds['external_ratio_pct']['median'] is not None \
            and inflow < thresholds['external_ratio_pct']['median'] \
            and not at_least(row, 'selected_external_monthly', 'upper_quartile')
        interest_available = row['coverage']['interest'] >= min(3, len(analysis['months']))
        navigation_available = row['coverage']['navigation'] >= min(3, len(analysis['months']))
        visible_demand = (interest_available and at_least(row, 'interest_monthly')) \
            or (navigation_available and at_least(row, 'navigation_monthly'))
        low_channels = []
        for key, label, available in [('interest_monthly', '관심 콘텐츠 조회', interest_available),
                                      ('navigation_monthly', '관광지 내비 검색', navigation_available)]:
            value, reference = metrics[key], thresholds[key]['median']
            if available and value is not None and reference and value < reference * .8:
                low_channels.append(label)
        visits_established = at_least(row, 'selected_external_monthly') or at_least(row, 'external_ratio_pct')
        outcome_gaps = [gap for gap in gaps if gap['metric'] in ('stay_ratio_pct', 'selected_spend_per_visit')]
        candidate_types = []
        known_visits = metrics['selected_external_monthly'] is not None
        if not active and known_visits:
            if at_least(row, 'tourism_resource_count') and low_channels:
                candidate_types.append({'key': 'promotion', 'label': '관광자원은 있지만 관심이 낮은 지역',
                    'reason': f"관광지 수는 부산 중앙값 이상이지만 {'·'.join(low_channels)} 지표가 중앙값보다 20% 이상 낮아 노출·홍보 연계를 검토할 지역입니다.",
                    'focus': '관광지가 얼마나 알려져 있는지 살펴볼 필요가 있어요.', 'low_channels': low_channels})
            if visible_demand and low_inflow:
                high_channels = [label for key, label, available in
                                 [('interest_monthly', '관심 콘텐츠 조회', interest_available),
                                  ('navigation_monthly', '관광지 내비 검색', navigation_available)]
                                 if available and at_least(row, key)]
                candidate_types.append({'key': 'interest_to_visit', 'label': '관심에 비해 외부 방문이 적은 지역',
                    'reason': f"{'·'.join(high_channels)} 월평균은 부산 중앙값 이상이지만 외부 방문 비율은 중앙값 미만이고 방문 규모는 상위 25%에 들지 않아 관심을 방문으로 연결할 여지가 있습니다.",
                    'high_channels': high_channels,
                    'focus': '관심이 실제 방문으로 이어지는지 살펴볼 필요가 있어요.'})
            if visits_established and outcome_gaps:
                low_consumption = any(gap['metric'] == 'selected_spend_per_visit' for gap in outcome_gaps)
                low_stay = any(gap['metric'] == 'stay_ratio_pct' for gap in outcome_gaps)
                label = '방문 대비 소비·숙박이 낮은 지역' if low_consumption and low_stay else \
                    '방문 대비 소비가 적은 지역' if low_consumption else '숙박 방문 비율이 낮은 지역'
                focus = '방문객의 지역 소비와 숙박을 늘릴 방안을 살펴봐요.' if low_consumption and low_stay else \
                    '방문객이 지역에서 더 소비할 방안을 살펴봐요.' if low_consumption else '방문객이 숙박까지 이어갈 방안을 살펴봐요.'
                candidate_types.append({'key': 'visit_to_value', 'label': label,
                    'reason': f"외부 방문 규모 또는 비율은 부산 중앙값 이상이지만 {'·'.join(gap['label'] for gap in outcome_gaps)} 지표가 비교 중앙값보다 20% 이상 낮아 소비·체류 연계를 검토할 지역입니다.",
                    'focus': focus})
        status = 'active' if active else 'candidate' if candidate_types else 'other'
        reasons = ['외부 방문·외부 소비가 모두 상위 25%이고 소비 전환·숙박자 비율 및 체류·편의 기준을 모두 충족합니다.'] if active \
            else [item['reason'] for item in candidate_types] or ['현재 자료에서 세 가지 후보 유형의 조건이 확인되지 않았습니다.']
        row.update(status=status, status_label=STATUS_LABELS[status], reasons=reasons,
                   comparison_basis=basis, peer_count=len(peers), gaps=gaps, active_checks=active_checks,
                   candidate_types=candidate_types)
    return rows, thresholds


def select_priority_candidates(rows, thresholds, limit=4):
    """Rank qualified regions only; never fill empty slots with unqualified ones."""
    def strength(row, key):
        value = row['metrics'].get(key)
        reference = thresholds[key]['upper_quartile']
        return min(max(value / reference, 0), 1) if value is not None and reference else 0

    qualified = [row for row in rows if row['status'] == 'candidate']
    for row in qualified:
        metrics = row['metrics']
        scores = {}
        for item in row['candidate_types']:
            if item['key'] == 'promotion':
                base = strength(row, 'tourism_resource_count')
                deficits = [1 - metrics[key] / thresholds[key]['median']
                            for key, source in [('interest_monthly', 'interest'), ('navigation_monthly', 'navigation')]
                            if metrics[key] is not None and thresholds[key]['median']
                            and (('관심 콘텐츠 조회' if source == 'interest' else '관광지 내비 검색') in item['low_channels'])]
                gap = max(deficits, default=0)
            elif item['key'] == 'interest_to_visit':
                base = max(strength(row, 'interest_monthly'), strength(row, 'navigation_monthly'))
                reference = thresholds['external_ratio_pct']['median']
                gap = 1 - metrics['external_ratio_pct'] / reference if reference else 0
            else:
                base = max(strength(row, 'selected_external_monthly'), strength(row, 'external_ratio_pct'))
                gap = max((-item['gap_pct'] / 100 for item in row['gaps']
                           if item['metric'] in ('stay_ratio_pct', 'selected_spend_per_visit')), default=0)
            scores[item['key']] = round(50 * base + 50 * min(max(gap, 0), 1), 2)
        row['type_scores'] = scores
        row['priority_score'] = max(scores.values(), default=0)
    qualified.sort(key=lambda row: (-row['priority_score'], row['sgg_cd']))
    type_keys = ('promotion', 'interest_to_visit', 'visit_to_value')
    # Joint assignment prevents a multi-type region taking another type's only candidate.
    options = [[None] + [row for row in qualified if key in row['type_scores']] for key in type_keys]
    best, best_key = (), None
    for assignment in product(*options):
        assigned = [row for row in assignment if row is not None]
        if len(assigned) > limit or len({row['sgg_cd'] for row in assigned}) != len(assigned):
            continue
        comparison = (-len(assigned), -sum(row['type_scores'][key] for key, row in zip(type_keys, assignment) if row is not None),
                      tuple(row['sgg_cd'] if row is not None else '~' for row in assignment))
        if best_key is None or comparison < best_key:
            best, best_key = assignment, comparison
    selected = set()
    for key, row in zip(type_keys, best):
        if row is not None:
            selected.add(row['sgg_cd'])
            row['representative_type'] = next(item for item in row['candidate_types'] if item['key'] == key)
    for row in qualified:
        if len(selected) >= limit:
            break
        selected.add(row['sgg_cd'])
    ordered = [row for row in qualified if row['sgg_cd'] in selected] + [row for row in qualified if row['sgg_cd'] not in selected]
    for index, row in enumerate(ordered):
        row['priority_rank'] = index + 1
        row['eligible_candidate'] = True
        if index >= limit:
            row.update(status='other', status_label=STATUS_LABELS['other'])
            row['reasons'] = ['후보 유형 조건은 충족하지만 유형별 대표와 종합 차순위로 선정한 4곳에는 포함되지 않았습니다.']
    return len(qualified)


def get_candidates(start_ym, end_ym, visitor_type='전체'):
    analysis = clusters.get_clusters(start_ym, end_ym, 5, visitor_type)
    evidence = activation_candidates.get_evidence(analysis['months'], visitor_type)
    rows, thresholds = classify(analysis, evidence)
    eligible_count = select_priority_candidates(rows, thresholds)
    return {'filters': analysis['filters'], 'months': analysis['months'], 'regions': rows,
            'cluster_profiles': analysis.get('profiles', []), 'feature_labels': analysis.get('feature_labels', {}),
            'excluded': analysis['excluded'], 'thresholds': thresholds, 'eligible_count': eligible_count,
            'counts': {status: sum(row['status'] == status for row in rows) for status in STATUS_LABELS},
            'method': {'version': RULE_VERSION, 'period_basis': '군집과 동일한 공통 수집 월',
                       'active_scope': '외지인+외국인의 방문·소비, 동일 월 소비/방문 수, 숙박자 비율 및 체류·편의 기준을 모두 충족',
                       'conversion_scope': '외지인+외국인 소비(천원)/동일 월 외부 방문 수. 실제 개인별 지출이 아닌 연결 지표',
                       'candidate_scope': '전체는 외지인+외국인, 내국인은 외지인, 외지인·외국인은 해당 유형',
                       'candidate_logic': '세 유형 중 하나 이상 충족. 유형 중복 허용, 이미 활성화된 지역 우선 제외',
                       'priority_logic': '유형별 대표를 중복 없이 최대 1곳씩 우선 선정한 후 종합 점수 차순위로 최대 4곳 구성. 대표 배정은 유형 수 최대화 후 유형별 점수 합 최대화. 기반 강도 50% + 연결 격차 50%, 동점은 구군 코드 순',
                       'candidate_conversion_scope': '선택 대상의 동일 월 소비/방문 수. 체류·시설은 공통 지표',
                       'interest_scope': '언어권별 콘텐츠 조회, 실제 방문 수 아님',
                       'navigation_scope': '수집된 관광지 검색. 외지인 선택 시 외지인, 나머지는 전체 검색',
                       'facility_scope': '현재 시설 수. 낮은 수가 공급 부족을 확정하지 않음',
                       'proxy_spending_used': False,
                       'notes': '상대 기준의 검토 후보이며 미래 성장 예측이나 정책 효과 판정이 아닙니다.'}}
