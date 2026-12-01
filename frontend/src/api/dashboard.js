const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
let availablePeriod;

async function queryPeriod(year, startYear = year, signal) {
  if (year !== 'all') return { start_ym: `${startYear}-01`, end_ym: `${year}-12` };
  if (!availablePeriod) await getAvailableYears(signal);
  if (!availablePeriod) throw new Error('조회할 수집 기간이 없습니다.');
  return availablePeriod;
}

export async function getDistrictVisitors({ year, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal), visitor_type: visitor });
  const response = await fetch(`${apiBaseUrl}/dashboard/districts?${params}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '구·군별 방문자 조회에 실패했습니다.');
  return data;
}

export async function getTourismClusters({ year, startYear = year, clusterCount = 5, visitor = '전체' }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, startYear, signal), cluster_count: String(clusterCount), visitor_type: visitor });
  const response = await fetch(`${apiBaseUrl}/tourism/clusters?${params}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '관광 군집 분석에 실패했습니다.');
  return data;
}

export async function getAvailableYears(signal) {
  const response = await fetch(`${apiBaseUrl}/dashboard/periods`, { signal });
  if (!response.ok) throw new Error('수집 기간 조회에 실패했습니다.');
  const periods = await response.json();
  const months = Object.values(periods).flatMap(({ months = [] }) => months)
    .filter(month => /^\d{4}-\d{2}$/.test(month)).sort();
  availablePeriod = months.length ? { start_ym: months[0], end_ym: months.at(-1) } : undefined;
  return [...new Set(
    Object.values(periods).flatMap(({ months = [] }) =>
      months.filter(month => /^\d{4}-\d{2}$/.test(month)).map(month => month.slice(0, 4))
    )
  )].sort((a, b) => Number(b) - Number(a));
}

export async function getDashboardSummary({ year, sggCd, visitor }, signal) {
  const params = new URLSearchParams({
    ...await queryPeriod(year, year, signal),
    visitor_type: visitor,
  });
  if (sggCd) params.set('sgg_cd', sggCd);
  const response = await fetch(`${apiBaseUrl}/dashboard/summary?${params}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '주요 지표 조회에 실패했습니다.');
  return data;
}

export async function getDashboardTrends({ year, startYear = year, sggCd, visitor, interval = 'month' }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, startYear, signal), visitor_type: visitor, interval });
  if (sggCd) params.set('sgg_cd', sggCd);
  const response = await fetch(`${apiBaseUrl}/dashboard/trends?${params}`, { signal });
  if (!response.ok) throw new Error('월별 추이 조회에 실패했습니다.');
  return response.json();
}

export async function getVisitorRankings({ year, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal),
    visitor_type: visitor, metric: 'visitor_count', limit: '5' });
  const response = await fetch(`${apiBaseUrl}/dashboard/rankings?${params}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '방문자 순위 조회에 실패했습니다.');
  return data;
}

export async function getRegionComparison({ year, sggCd, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal),
    sgg_cd: sggCd, visitor_type: visitor });
  const response = await fetch(`${apiBaseUrl}/dashboard/comparison?${params}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '지역 비교 조회에 실패했습니다.');
  return data;
}
