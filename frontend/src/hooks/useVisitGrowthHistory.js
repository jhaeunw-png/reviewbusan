import { useEffect, useState } from 'react';
import { getDashboardTrends } from '../api/dashboard';

export default function useVisitGrowthHistory({ year, sggCd }) {
  const [result, setResult] = useState(null);
  const key = JSON.stringify([year, sggCd]);
  useEffect(() => {
    if (!year || !sggCd) return;
    const controller = new AbortController();
    Promise.all(['외지인', '외국인'].map(visitor => getDashboardTrends({
      year, startYear: year === 'all' ? 'all' : String(Number(year) - 1), sggCd, visitor,
    }, controller.signal))).then(([outside, foreign]) => {
      const foreignMonths = new Map(foreign.points.map(point => [point.period, point.visitor_count]));
      const totals = new Map(outside.points.map(point => {
        const other = foreignMonths.get(point.period);
        return [point.period, point.visitor_count == null || other == null ? null : Number(point.visitor_count) + Number(other)];
      }));
      const points = [...totals].map(([period, count]) => {
        const previous = totals.get(`${Number(period.slice(0, 4)) - 1}${period.slice(4)}`);
        return { period, count, growth: count == null || previous == null || previous === 0 ? null : (count / previous - 1) * 100 };
      }).filter(point => year === 'all' || point.period.startsWith(String(year)));
      if (!controller.signal.aborted) setResult({ key, points });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ key, error: error.message });
    });
    return () => controller.abort();
  }, [year, sggCd, key]);
  const current = result?.key === key ? result : null;
  return { points: current?.points ?? [], error: current?.error, loading: Boolean(year && sggCd) && !current };
}
