import { useEffect, useId, useMemo, useState } from 'react';
import InterestBubbleChart from './InterestBubbleChart';
import { INTEREST_BUBBLE_LIMIT } from '../utils/interestBubbleLayout';
import { getInterestPlaces } from '../api/dashboard';
import LoadingIndicator from './LoadingIndicator';
import './InterestWordCloud.css';

const groups = {
  navigation: [['전체', '전체'], ['현지인', '현지인'], ['외지인', '외지인']],
  interest: [['내국인', '내국인'], ['영어권', '영어권'], ['일본어', '일본어권'], ['중간체', '중문 간체'], ['중번체', '중문 번체']],
};
const format = new Intl.NumberFormat('ko-KR');

export default function InterestWordCloud({ year, sggCd, audienceMode = false, className = '' }) {
  const id = useId();
  const [source, setSource] = useState(audienceMode ? 'foreign' : 'navigation');
  const [group, setGroup] = useState('전체');
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(null);
  const key = JSON.stringify([year, sggCd, source, group, attempt]);
  useEffect(() => {
    if (!year || (!sggCd && !audienceMode)) return;
    const controller = new AbortController();
    getInterestPlaces({ year, sggCd, source, group }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult({ key, data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ key, error: error.message }); });
    return () => controller.abort();
  }, [year, sggCd, source, group, key, audienceMode]);
  const current = result?.key === key ? result : null;
  const words = useMemo(() => (current?.data?.data ?? []).map(row => ({
    id: row.poi_id ?? row.content_id,
    name: row.place_nm ?? row.representative_nm ?? row.content_nm,
    count: Number(row.search_count ?? row.visitor_count ?? 0),
  })).filter(word => word.name && word.count > 0).sort((a, b) => b.count - a.count), [current?.data]);
  const unit = source === 'navigation' ? '검색' : '콘텐츠 조회';
  const visibleCount = Math.min(words.length, INTEREST_BUBBLE_LIMIT);
  return <section className={`card interest-cloud-card ${className}`} aria-labelledby={`${id}-title`}>
    <div className="interest-cloud-heading">
      <h3 id={`${id}-title`}>관심 관광지</h3>
      <div className="interest-cloud-controls">
        <div className="interest-cloud-tabs" role="group" aria-label="관심 관광지 자료">
          {(audienceMode ? [['navigation', '내국인'], ['foreign', '외국인']] : [['navigation', '내비 검색'], ['interest', '관광 콘텐츠 관심']]).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={source === value} onClick={() => {
              setSource(value); setGroup(value === 'navigation' ? '전체' : '내국인'); setActive(null);
            }}>{label}</button>)}
        </div>
        {!audienceMode && <select aria-label={source === 'navigation' ? '검색 대상' : '콘텐츠 언어권'} value={group}
          onChange={event => { setGroup(event.target.value); setActive(null); }}>
          {groups[source].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
      </div>
    </div>
    <div className="interest-cloud-stage" aria-busy={!current}>
      {!current ? <LoadingIndicator label="관심 관광지를 불러오는 중입니다."/>
        : current.error ? <div className="interest-cloud-message" role="alert">{current.error}
          <button type="button" onClick={() => setAttempt(value => value + 1)}>다시 시도</button></div>
          : !words.length ? <p className="interest-cloud-message">선택한 조건의 관심 관광지 자료가 없습니다.</p>
            : <InterestBubbleChart words={words} unit={unit} onHover={word => setActive(word ? { key, ...word } : null)}/>}
    </div>
    <div className="interest-cloud-caption" aria-live="polite">
      {active?.key === key ? <><strong>{active.name}</strong><span>{unit} {format.format(active.count)}건</span></>
        : <span>{source === 'navigation' ? `관광지 내비 검색 상위 ${visibleCount}곳 · 버블 면적은 검색 수에 비례` : `${source === 'foreign' ? '외국어권' : '언어권별'} 콘텐츠 조회 상위 ${visibleCount}곳 · 버블 면적은 조회 수에 비례`}</span>}
    </div>
  </section>;
}
