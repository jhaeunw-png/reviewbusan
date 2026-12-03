import { clusterFeatures } from './clusterFeatures';

// Descriptive names only: no growth or causal interpretation of PCA axes.
// 0.5 standardized units is the minimum for a prominent characteristic.
export function describeCluster(profile, visitor = '전체') {
  const z = profile.standardized_mean;
  const value = key => Number.isFinite(z[key]) ? z[key] : 0;
  const candidates = [
    ['현지인 중심', value('local_pct'), ['local_pct']],
    ['외국인 유입', value('foreign_pct'), ['foreign_pct']],
    ['외지인 유입', value('outside_pct'), ['outside_pct']],
    ['방문 활성', value('visitor_count'), ['visitor_count']],
    ['관광소비', value('spend_per_visitor'), ['spend_per_visitor']],
    ['숙박소비', value('lodging_spend_pct'), ['lodging_spend_pct']],
    ['체류·숙박', (value('stay_ratio_pct') + value('stay_count')) / 2, ['stay_ratio_pct', 'stay_count']],
    ['관광자원', value('tourism_resource_count'), ['tourism_resource_count']],
    ['수도권 유입', value('capital_pct'), ['capital_pct']],
    ['교통 이용', value('transport_count'), ['transport_count']],
  ].filter(([, score]) => score >= 0.5).sort((a, b) => b[1] - a[1]);
  // Pick at most one external-origin characteristic so the name stays concise.
  const chosen = candidates.reduce((items, item) => {
    const inflow = label => label.endsWith('유입');
    if (items.length < 2 && !(inflow(item[0]) && items.some(other => inflow(other[0])))) return [...items, item];
    return items;
  }, []);
  const living = value('local_pct') >= 0.5 && value('outside_pct') < -0.5 && value('foreign_pct') < -0.5 && value('transport_count') > 0.3;
  const name = living ? '일반생활권형' : chosen.length ? `${chosen.map(item => item[0]).join('·')}형` : '복합·균형형';
  const labels = Object.fromEntries(clusterFeatures.map(([key, label]) => [key, key === 'visitor_count' ? `${visitor} 방문 수` : label]));
  const high = Object.entries(z).filter(([, score]) => score >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const low = Object.entries(z).filter(([, score]) => score <= -0.5).sort((a, b) => a[1] - b[1]).slice(0, 1);
  const description = [
    high.length ? `${high.map(([key]) => labels[key] ?? key).join('와 ')} 지표가 상대적으로 높습니다.` : '두드러지게 높은 지표가 적고 여러 특성이 혼합되어 있습니다.',
    low.length ? `${labels[low[0][0]] ?? low[0][0]} 지표는 상대적으로 낮습니다.` : '',
  ].filter(Boolean).join(' ');
  return { name, description };
}

// Use the same profile-derived type names across maps, charts and detail cards.
export function getClusterNames(data, visitor = data?.filters?.visitor_type ?? '전체') {
  return Object.fromEntries((data?.profiles ?? []).map(profile => [profile.cluster, describeCluster(profile, visitor).name]));
}
