import { requestJson } from './request';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
let availablePeriod;
const pendingDiagnoses = new Map();
const pendingCandidateAssistance = new Map();

export async function getCandidateAssistance({ year, sggCd, mode = 'plan', question = '', history = [], scope = 'district', topic = '' }) {
  const cityMode = mode === 'consult_city' || mode === 'cluster_policy';
  const queryScope = cityMode ? 'busan' : scope;
  const queryQuestion = mode === 'cluster_policy'
    ? `군집별 정책 방향 상담: ${question || `필요 정책 파악: ${year}년 실제 군집별로 소속 구군, 주요 특성 한 줄, 필요한 정책 2~3개와 짧은 이유만 정리해 주세요. 긴 진단이나 실행계획은 덧붙이지 마세요.`}` : question;
  const payload = { ...await queryPeriod(year, year), sgg_cd: queryScope === 'busan' ? null : sggCd,
    mode: cityMode ? 'consult' : mode, question: queryQuestion, history, scope: queryScope,
    topic: mode === 'cluster_policy' ? '군집별 정책 방향' : topic };
  const key = JSON.stringify(payload);
  if (!pendingCandidateAssistance.has(key)) {
    const request = requestJson(`${apiBaseUrl}/diagnosis/candidate-assistance`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).finally(() => pendingCandidateAssistance.delete(key));
    pendingCandidateAssistance.set(key, request);
  }
  return pendingCandidateAssistance.get(key);
}

export async function getRegionDiagnosis({ year, sggCd, visitor }, { question = '', history = [] } = {}) {
  const payload = { ...await queryPeriod(year, year), sgg_cd: sggCd, visitor_type: visitor, question, history };
  const key = JSON.stringify(payload);
  if (!pendingDiagnoses.has(key)) {
    const request = (async () => {
      return requestJson(`${apiBaseUrl}/diagnosis/analyze`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
    })().finally(() => pendingDiagnoses.delete(key));
    pendingDiagnoses.set(key, request);
  }
  return pendingDiagnoses.get(key);
}

async function queryPeriod(year, startYear = year, signal) {
  if (year !== 'all') return { start_ym: `${startYear}-01`, end_ym: `${year}-12` };
  if (!availablePeriod) await getAvailableYears(signal);
  if (!availablePeriod) throw new Error('조회할 수집 기간이 없습니다.');
  return availablePeriod;
}

export async function getDistrictVisitors({ year, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal), visitor_type: visitor });
  return requestJson(`${apiBaseUrl}/dashboard/districts?${params}`, { signal });
}

export async function getTourismClusters({ year, startYear = year, clusterCount = 5, visitor = '전체' }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, startYear, signal), cluster_count: String(clusterCount), visitor_type: visitor });
  return requestJson(`${apiBaseUrl}/tourism/clusters?${params}`, { signal });
}

export async function getAvailableYears(signal) {
  const periods = await requestJson(`${apiBaseUrl}/dashboard/periods`, { signal });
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
  return requestJson(`${apiBaseUrl}/dashboard/summary?${params}`, { signal });
}

export async function getDashboardTrends({ year, startYear = year, sggCd, visitor, interval = 'month' }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, startYear, signal), visitor_type: visitor, interval });
  if (sggCd) params.set('sgg_cd', sggCd);
  return requestJson(`${apiBaseUrl}/dashboard/trends?${params}`, { signal });
}

export async function getVisitorRankings({ year, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal),
    visitor_type: visitor, metric: 'visitor_count', limit: '5' });
  return requestJson(`${apiBaseUrl}/dashboard/rankings?${params}`, { signal });
}

export async function getRegionComparison({ year, sggCd, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal),
    sgg_cd: sggCd, visitor_type: visitor });
  return requestJson(`${apiBaseUrl}/dashboard/comparison?${params}`, { signal });
}

export async function getInterestPlaces({ year, sggCd, source, group }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal), limit: '100' });
  if (sggCd) params.set('sgg_cd', sggCd);
  if (source === 'navigation') {
    params.set('audience_type', group);
    params.set('place_type', '관광지');
  } else if (source !== 'foreign') params.set('language', group);
  const endpoint = source === 'navigation' ? 'navigation' : source === 'foreign' ? 'foreign-interests' : 'interests';
  return requestJson(`${apiBaseUrl}/tourism/${endpoint}?${params}`, { signal });
}

export async function getActivationCandidates({ year, visitor }, signal) {
  const params = new URLSearchParams({ ...await queryPeriod(year, year, signal), visitor_type: visitor });
  return requestJson(`${apiBaseUrl}/tourism/candidates?${params}`, { signal });
}
