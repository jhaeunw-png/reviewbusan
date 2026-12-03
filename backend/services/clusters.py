import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from repositories import clusters, facilities, sigungu
from services.validation import validate_filters


FEATURES = {
    'visitor_count': '선택 유형 방문 수',
    'tourism_resource_count': '관광지 수',
    'spend_per_visitor': '1인당 관광소비',
    'lodging_spend_pct': '숙박소비비율',
    'local_pct': '현지인 비율',
    'outside_pct': '외지인 비율',
    'foreign_pct': '외국인 비율',
    'capital_pct': '외지인 중 수도권 비중',
    'stay_ratio_pct': '평균 숙박자비율',
    'stay_count': '숙박업소 수',
    'transport_count': '대중교통 이용 건수',
}
LOG_FEATURES = ['visitor_count', 'tourism_resource_count', 'stay_count', 'transport_count']


def build_features(regions, sources, counts):
    codes = {row['sgg_cd'] for row in regions}
    indexed = {key: {(row['sgg_cd'], row['base_ym']): row for row in rows}
               for key, rows in sources.items()}
    month_sets = [{month for _, month in rows
                   if all((code, month) in rows for code in codes)} for rows in indexed.values()]
    months = sorted(set.intersection(*month_sets))
    if not months:
        raise ValueError(422, '모든 구·군의 분석 지표가 공통으로 수집된 월이 없습니다.')
    result, excluded = [], []
    for region in regions:
        code = region['sgg_cd']
        def total(source, field):
            return sum(float(indexed[source][code, month][field]) for month in months)
        visitors, spend, origins = total('visitors', 'total'), total('spending', 'total'), total('residences', 'total')
        if min(visitors, spend, origins) <= 0:
            excluded.append({**region, 'reason': '비율 계산의 분모가 0입니다.'})
            continue
        features = {
            'visitor_count': total('visitors', 'selected_total'),
            'tourism_resource_count': counts['tourism_resource_count'].get(code, 0),
            'spend_per_visitor': spend / visitors,
            'lodging_spend_pct': total('spending', 'lodging') / spend * 100,
            'local_pct': total('visitors', 'local_count') / visitors * 100,
            'outside_pct': total('visitors', 'outside') / visitors * 100,
            'foreign_pct': total('visitors', 'foreign_count') / visitors * 100,
            'capital_pct': total('residences', 'capital') / origins * 100,
            'stay_ratio_pct': total('stays', 'ratio') / len(months),
            'stay_count': counts['stay_count'].get(code, 0),
            'transport_count': total('transport', 'total'),
        }
        result.append({**region, 'features': features})
    return result, months, excluded


def analyze(rows, cluster_count=None):
    if len(rows) < 3:
        raise ValueError(422, '군집 분석에 필요한 구·군 자료가 부족합니다.')
    keys = list(FEATURES)
    matrix = np.array([[row['features'][key] for key in keys] for row in rows], dtype=float)
    if not np.isfinite(matrix).all():
        raise ValueError(422, '분석 지표에 유효하지 않은 값이 있습니다.')
    for key in LOG_FEATURES:
        index = keys.index(key)
        if (matrix[:, index] < 0).any():
            raise ValueError(422, '시설 수와 교통 이용 건수는 음수일 수 없습니다.')
        matrix[:, index] = np.log1p(matrix[:, index])
    scaler = StandardScaler()
    scaled = scaler.fit_transform(matrix)
    unique = len(np.unique(scaled, axis=0))
    maximum = min(6, len(rows) - 1, unique)
    if maximum < 2:
        raise ValueError(422, '구·군의 지표가 모두 같아 군집을 구분할 수 없습니다.')
    if cluster_count is not None and not 2 <= cluster_count <= maximum:
        raise ValueError(422, f'군집 수는 2~{maximum} 사이여야 합니다.')
    candidates = []
    with threadpool_limits(limits=1):
        for k in range(2, maximum + 1):
            model = KMeans(n_clusters=k, random_state=42, n_init=20)
            labels = model.fit_predict(scaled)
            candidates.append((float(silhouette_score(scaled, labels)), k, model, labels))
    chosen = next(item for item in candidates if item[1] == cluster_count) if cluster_count else max(candidates, key=lambda item: (item[0], -item[1]))
    silhouette, k, model, labels = chosen
    # Cluster numbers are descriptive, never rankings. Canonicalize their order for repeatability.
    order = sorted(range(k), key=lambda index: tuple(model.cluster_centers_[index]))
    cluster_ids = {original: index + 1 for index, original in enumerate(order)}
    pca = PCA(n_components=2, svd_solver='full')
    coordinates = pca.fit_transform(scaled)
    points = []
    for row, z, label, coordinate in zip(rows, scaled, labels, coordinates):
        points.append({**row, 'cluster': cluster_ids[int(label)],
                       'pc1': float(coordinate[0]), 'pc2': float(coordinate[1]),
                       'standardized': {key: round(float(value), 6) for key, value in zip(keys, z)}})
    return {
        'points': points, 'cluster_count': k, 'silhouette': round(silhouette, 4),
        'candidates': [{'k': count, 'silhouette': round(score, 4), 'inertia': round(float(candidate.inertia_), 4)}
                       for score, count, candidate, _ in candidates],
        'scaler': {'mean': dict(zip(keys, scaler.mean_.tolist())), 'scale': dict(zip(keys, scaler.scale_.tolist()))},
        'pca': {'explained_variance_ratio': pca.explained_variance_ratio_.tolist(),
                'cumulative_explained_variance_ratio': float(pca.explained_variance_ratio_.sum()),
                'components': [dict(zip(keys, component.tolist())) for component in pca.components_]},
        'profiles': [{'cluster': cluster_ids[index], 'standardized_mean': dict(zip(keys, model.cluster_centers_[index].tolist()))}
                     for index in order],
    }


def get_clusters(start_ym, end_ym, cluster_count=5, visitor_type='전체'):
    validate_filters(start_ym, end_ym, visitor_type=visitor_type)
    rows, months, excluded = build_features(sigungu.get_sigungu('26'), clusters.get_sources(start_ym, end_ym, visitor_type), facilities.get_facility_counts())
    return {
        **analyze(rows, cluster_count), 'filters': {'start_ym': start_ym, 'end_ym': end_ym, 'visitor_type': visitor_type},
        'months': months, 'excluded': excluded, 'feature_labels': FEATURES,
        'method': {'algorithm': 'log1p(count_features) + StandardScaler + KMeans', 'log_features': LOG_FEATURES, 'projection': 'PCA(n_components=2, svd_solver=full)', 'random_state': 42, 'n_init': 20,
                   'selection': 'maximum_silhouette' if cluster_count is None else 'requested_k',
                   'period_basis': 'all_districts_common_months', 'visitor_scope': visitor_type,
                   'feature_scopes': {key: visitor_type if key == 'visitor_count' else '전체 공통 지표' for key in FEATURES},
                   'facility_scope': '현재 시설 스냅샷', 'spend_unit': '천원/방문자',
                   'visitor_composition': '현지인·외지인·외국인 비율은 전체 방문 수를 분모로 계산하며 합계가 100%입니다. 세 지표를 각각 표준화해 구성 비율에 추가 가중이 적용됩니다.',
                   'axis_meaning': '표준화한 11개 지표의 주성분 1·2. 군집은 PCA 이전 11차원에서 계산합니다.'},
    }
