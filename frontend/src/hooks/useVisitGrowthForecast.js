import { useEffect, useState } from 'react';
import { requestJson } from '../api/request';
import { compareForecast } from '../components/forecastComparison';

const baseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export default function useVisitGrowthForecast(sggCd, values, holidayValues = {}) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const params = new URLSearchParams({ sgg_cd: sggCd, input_mode: 'absolute', ...values,
    ...(Object.keys(holidayValues).length ? { holiday_values: JSON.stringify(holidayValues) } : {}) }).toString();
  const key = `${params}:${attempt}`;
  useEffect(() => {
    if (!sggCd) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      requestJson(`${baseUrl}/forecast/visitor-growth?${params}`, { signal: controller.signal })
        .then(data => {
          if (data.data_source !== 'database_only') throw new Error('DB 전용 예측 모델을 준비 중입니다. 다시 시도해 주세요.');
          if (!controller.signal.aborted) setResult(previous => {
            const baseline = previous?.sggCd === sggCd ? previous.baseline ?? data : data;
            try {
              return { key, sggCd, baseline, data: compareForecast(baseline, data) };
            } catch (error) {
              return { ...previous, key, sggCd, error: error.message };
            }
          });
        }).catch(error => {
          if (!controller.signal.aborted) setResult(previous => ({
            ...(previous?.sggCd === sggCd ? previous : {}), key, sggCd, error: error.message,
          }));
        });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [sggCd, params, key]);
  const current = result?.sggCd === sggCd ? result : null;
  const safeData = current?.data?.data_source === 'database_only' ? current.data : null;
  return { data: safeData, error: current?.key === key ? current.error : null,
    loading: Boolean(sggCd) && !safeData && current?.key !== key,
    updating: Boolean(safeData) && current.key !== key,
    retry: () => setAttempt(value => value + 1) };
}
