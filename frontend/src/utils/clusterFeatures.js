import { spendingToWon } from './spending';

export const clusterFeatures = [
  ['visitor_count', '선택 유형 방문 수', '명', 0],
  ['tourism_resource_count', '관광지 수', '개소', 0],
  ['spend_per_visitor', '1인당 관광소비', '원', 1],
  ['lodging_spend_pct', '숙박소비비율', '%', 1],
  ['local_pct', '현지인 비율', '%', 1],
  ['outside_pct', '외지인 비율', '%', 1],
  ['foreign_pct', '외국인 비율', '%', 1],
  ['capital_pct', '외지인 중 수도권 비중', '%', 1],
  ['stay_ratio_pct', '평균 숙박자비율', '%', 1],
  ['stay_count', '숙박업소 수', '개소', 0],
  ['transport_count', '대중교통 이용 건수', '건', 0],
];
export function formatClusterFeature(features, [key, , unit, decimals]) {
  const value = features[key];
  return value == null ? '자료 없음' : `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: decimals }).format(key === 'spend_per_visitor' ? spendingToWon(value) : value)}${unit}`;
}
