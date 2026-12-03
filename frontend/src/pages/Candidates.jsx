import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import BusanMap from '../components/BusanMap';
import ClusterHeatmap from '../components/ClusterHeatmap';
import CandidateWeaknessFactors from '../components/CandidateWeaknessFactors';
import VisitorComposition from '../components/VisitorComposition';
import CandidateAssistant from '../components/CandidateAssistant';
import LoadingIndicator from '../components/LoadingIndicator';
import useActivationCandidates from '../hooks/useActivationCandidates';
import { clusterColors } from '../utils/clusterColors';
import { describeCluster, getClusterNames } from '../utils/clusterNames';
import { clusterFeatures, formatClusterFeature } from '../utils/clusterFeatures';
import districts from '../data/busanDistricts.json';
import './Candidates.css';

const statuses = [['active', '이미 활성화', '#929be7'], ['candidate', '관광 잠재 후보', '#3ab5be'], ['other', '그 외', '#e0e5ee']];
const format = (value, digits = 0) => value == null ? '자료 없음' : new Intl.NumberFormat('ko-KR', { maximumFractionDigits: digits }).format(value);

function StateMessage({ result, label, children, compact = false }) {
  if (compact && result.loading) return <div className="candidate-top-loading" aria-busy="true">
    <div className="candidate-top-grid" aria-hidden="true">{[0, 1, 2, 3].map(index => <div className="candidate-top-card candidate-top-placeholder" key={index}>
      <i/><i/>
    </div>)}</div>
    <LoadingIndicator label={label}/>
  </div>;
  if (result.loading) return <div className="candidate-chart-message"><LoadingIndicator label={label}/></div>;
  if (result.error) return <div className={`candidate-chart-message${compact ? ' candidate-top-error' : ''}`} role="alert">{result.error}<button onClick={result.retry}>다시 시도</button></div>;
  return children;
}

export default function Candidates() {
  const p = useOutletContext();
  const [selection, setSelection] = useState(null);
  const result = useActivationCandidates(p.year, p.visitor);
  const analysis = { ...p.clusterResult, loading: !p.year || p.clusterResult.loading };
  const rows = result.data?.regions ?? [];
  const names = getClusterNames(analysis.data, p.visitor);
  const typeName = cluster => names[cluster] ?? '유형 정보 없음';
  const points = analysis.data?.points ?? [];
  const candidates = rows.filter(row => row.status === 'candidate').sort((a, b) => a.priority_rank - b.priority_rank);
  const filterKey = `${p.year}:${p.visitor}`;
  const defaultCode = candidates.find(row => row.priority_rank === 1)?.sgg_cd ?? candidates[0]?.sgg_cd;
  const selectedCode = selection?.filterKey === filterKey && rows.some(row => row.sgg_cd === selection.code)
    ? selection.code : defaultCode;
  const selected = rows.find(row => row.sgg_cd === selectedCode);
  const selectedProfile = analysis.data?.profiles.find(profile => profile.cluster === selected?.cluster);
  const clusterDescription = selectedProfile ? describeCluster(selectedProfile, p.visitor) : null;
  const clusterMembers = points.filter(point => point.cluster === selected?.cluster);
  const selectRegion = (_, code) => setSelection({ filterKey, code });
  const inflowLabel = p.visitor === '외국인' ? '외국인 방문 비율' : ['내국인', '외지인'].includes(p.visitor) ? '외지인 방문 비율' : '외부 방문 비율';
  const colors = Object.fromEntries(rows.map(row => [row.sgg_cd, statuses.find(([status]) => status === row.status)[2]]));
  const types = Object.fromEntries(points.map(point => [point.sgg_cd, clusterColors[point.cluster - 1]]));
  const evidenceTooltips = Object.fromEntries(rows.map(row => [row.sgg_cd, <div className="candidate-tooltip" key={row.sgg_cd}>
    <strong>{row.sgg_nm} · {row.status_label}</strong><span>{typeName(row.cluster)}</span>
    {row.candidate_types?.length > 0 && <span>{row.candidate_types.map(type => type.label).join(' · ')}</span>}
    <dl>
      <div><dt>{inflowLabel}</dt><dd>{row.metrics.external_ratio_pct == null ? '자료 없음' : `${format(row.metrics.external_ratio_pct, 1)}%`}</dd></div>
      <div><dt>전체 외부 방문 · 월평균</dt><dd>{format(row.metrics.external_monthly)}명</dd></div>
      <div><dt>관심 콘텐츠 · 수집 월평균</dt><dd>{format(row.metrics.interest_monthly)}회</dd></div>
      <div><dt>관광지 검색 · 수집 월평균</dt><dd>{format(row.metrics.navigation_monthly)}건</dd></div>
      <div><dt>선택 대상 소비/방문 수</dt><dd>{row.metrics.selected_spend_per_visit == null ? '자료 없음' : `${format(row.metrics.selected_spend_per_visit * 1000)}원`}</dd></div>
    </dl><p>{row.candidate_types?.length ? row.candidate_types.map(type => type.focus).join(' · ') : row.reasons.join(' ')}</p>
    {row.status === 'other' && row.active_checks && <p>활성 자동 제외 보류: {row.active_checks.filter(check => !check.passed).map(check => check.label).join(' · ')}</p>}
  </div>]));
  const clusterTooltips = Object.fromEntries(points.map(point => [point.sgg_cd, <div className="candidate-tooltip" key={point.sgg_cd}>
    <strong>{point.sgg_nm} · {typeName(point.cluster)}</strong>
    <dl>{clusterFeatures.map(feature => <div key={feature[0]}><dt>{feature[1]}</dt><dd>{formatClusterFeature(point.features, feature)}</dd></div>)}</dl>
  </div>]));
  return <>
    <section className="candidate-top-section" aria-label="관광 잠재 후보 TOP 4">
      <div className="candidate-results-heading"><h3>관광 잠재 후보 TOP 4</h3></div>
      <StateMessage result={result} label="관광 잠재 후보를 불러오는 중입니다." compact>
        <div className="candidate-top-grid">{candidates.map(row => <button type="button"
          className={`candidate-top-card${row.priority_rank === 1 ? ' is-first' : ''}${selectedCode === row.sgg_cd ? ' is-selected' : ''}`}
          key={row.sgg_cd} aria-pressed={selectedCode === row.sgg_cd} onClick={() => selectRegion(null, row.sgg_cd)}>
          <span className="candidate-top-rank-group"><span className="candidate-top-rank">TOP {row.priority_rank}</span>
          {row.priority_rank === 1 && <span className="candidate-top-crown" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="m5 10 6 5 5-9 5 9 6-5-3 14H8L5 10Z" fill="currentColor" fillOpacity=".2" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 27h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="5" cy="8" r="2" fill="currentColor"/><circle cx="16" cy="4" r="2" fill="currentColor"/><circle cx="27" cy="8" r="2" fill="currentColor"/></svg></span>}
          </span><strong>{row.sgg_nm}</strong>
          <span className="candidate-top-type">{row.representative_type?.label ?? row.candidate_types.map(type => type.label).join(' · ')}</span>
        </button>)}</div>
        {!candidates.length && <div className="card candidate-empty">선택한 조건에서 선정된 후보가 없습니다.</div>}
      </StateMessage>
    </section>
    <div className="candidate-analysis-grid">
      <section className="card candidate-visual-card"><h3>관광 활성화 후보 지도</h3>
        <StateMessage result={result} label="관광 활성화 후보를 분류하는 중입니다.">
          <BusanMap selectedRegion={selectedCode} onSelect={selectRegion} regionColors={colors} defaultColor="#e0e5ee" regionTooltips={evidenceTooltips}
            regionDescriptions={Object.fromEntries(districts.map(district => [district.code,
              `${district.name} · ${rows.find(row => row.sgg_cd === district.code)?.status_label ?? '분석 자료 없음'}`]))} viewBox="28 -4 776 744"/>
        </StateMessage>
        <div className="candidate-map-legend">{statuses.map(([status, label, color]) => <span key={status}><i style={{ background: color }}/>{label}
          {result.data && ` ${status === 'other' ? districts.length - rows.filter(row => row.status !== 'other').length : rows.filter(row => row.status === status).length}`}</span>)}</div>
      </section>
      <section className="card candidate-cluster-card" aria-label="부산 관광지역 군집 분석">
      <h3>부산 관광지역 유형·특성 분석</h3>
      <div className="candidate-cluster-content">
      <div className="candidate-visual-card">
        <StateMessage result={analysis} label="관광 군집 지도를 불러오는 중입니다.">
          <BusanMap regionColors={types} defaultColor="#e0e5ee" regionTooltips={clusterTooltips}
            regionDescriptions={Object.fromEntries(points.map(point => [point.sgg_cd, `${point.sgg_nm} · ${typeName(point.cluster)}`]))} viewBox="28 -4 776 744"/>
        </StateMessage>
        <div className="candidate-map-legend">{clusterColors.slice(0, analysis.data?.cluster_count ?? 0).map((color, index) => <span key={index}><i style={{ background: color }}/>{typeName(index + 1)}</span>)}</div>
      </div>
      <div className="candidate-visual-card">
        <StateMessage result={analysis} label="군집별 관광 특성을 불러오는 중입니다.">
          <ClusterHeatmap result={analysis} year={p.year} chartHeight={350}/>
        </StateMessage>
      </div>
      </div>
      </section>
    </div>
    {result.data && <>
      <div className="candidate-detail-grid">
      <section className="candidate-results" aria-label="선택 지역 상세 설명" aria-live="polite">
        {selected ? <article className="card candidate-region-card candidate-selected-detail">
          <div className="candidate-region-heading"><h3>{selected.sgg_nm} 상세 설명</h3><span>{selected.status_label} · {typeName(selected.cluster)}</span></div>
          <div className="candidate-type-tags">{selected.candidate_types?.map(type => <span key={type.key} className={`is-${type.key}`}>{type.label}</span>)}</div>
          <ul>{selected.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
          {selected.eligible_candidate && selected.status === 'other' && <p className="candidate-detail-note">유형 조건 충족 · 우선 검토 순위 {selected.priority_rank}위</p>}
          <div className="candidate-profile-row">
          <div className="candidate-detail-metrics">
            {[
              ['tourism_resource_count', '관광지 수', '개소', 0],
              ['stay_count', '숙박업소 수', '개소', 0],
            ].map(([key, label, unit, digits]) => <div key={key}><span>{label}</span><strong>{selected.metrics[key] == null ? '자료 없음' : `${format(selected.metrics[key], digits)}${unit}`}</strong></div>)}
          </div>
          {clusterDescription && <div className="candidate-cluster-summary" style={{ '--cluster-color': clusterColors[selected.cluster - 1] }}>
            <div className="candidate-cluster-summary-heading"><span>같은 유형 · {clusterMembers.length}개 구·군</span><strong>{clusterDescription.name}</strong></div>
            <p>{clusterDescription.description}</p>
            <div className="candidate-cluster-members" aria-label="같은 군집의 지역">{clusterMembers.map(member => <span key={member.sgg_cd} className={member.sgg_cd === selected.sgg_cd ? 'is-current' : undefined}>{member.sgg_nm}</span>)}</div>
          </div>}
          </div>
          <div className="candidate-place-evidence">
            {[
              ['interest_domestic', '내국인 관심 콘텐츠', '회'],
              ['interest_foreign', '외국인 관심 콘텐츠', '회'],
              ['navigation', '관광지 내비 검색', '건'],
            ].map(([source, title, unit]) => <div key={source} className={`candidate-place-column is-${source}`}>
              <div className="candidate-place-heading"><h4>{title}</h4><span>TOP 5</span>
              </div>
              {selected.places?.[source]?.length ? <ol>{selected.places[source].map((place, index) => <li key={place.place_id} title={`${place.place_name || place.place_id} · 실제 수집 ${place.observed_months}개월의 합계`}>
                <span className="candidate-place-rank">{index + 1}</span><span className="candidate-place-name">{place.place_name || `관광지 ${place.place_id}`}</span><strong>{format(place.total)}<small>{unit}</small></strong>
              </li>)}</ol> : <p>선택 기간의 수집 자료가 없습니다.</p>}
            </div>)}
          </div>
        </article> : <div className="card candidate-empty">지도에서 구·군을 선택하면 해당 지역의 상세 설명이 표시됩니다.</div>}
      </section>
      {selected && <section className="card candidate-weakness-card" aria-label={`${selected.sgg_nm} 주요 취약요인`} aria-live="polite">
        <CandidateWeaknessFactors region={selected} regions={rows} months={result.data.months}/>
        <VisitorComposition key={selected.sgg_cd} embedded showTotal composition={{
          counts: ['local_pct', 'outside_pct', 'foreign_pct'].map(key => selected.metrics[key] == null || selected.metrics.visitor_count == null
            ? null : selected.metrics.visitor_count * selected.metrics[key] / 100),
        }}/>
      </section>}
      </div>
      <details className="candidate-method card"><summary>후보 지역은 어떻게 선정하나요?</summary>
        <div className="candidate-method-steps">
          <section><span className="candidate-method-number">01</span><h4>이미 활성화된 곳 제외</h4>
            <p>외부 방문과 소비가 모두 많고, 소비·숙박 및 시설 기준까지 충족한 지역을 먼저 제외해요.</p>
          </section>
          <section><span className="candidate-method-number">02</span><h4>보완할 연결고리 찾기</h4>
            <ul><li><b>관광자원은 있지만 관심이 낮은 곳</b><span>관광지 수에 비해 콘텐츠 조회나 검색이 낮아요.</span></li>
              <li><b>관심에 비해 외부 방문이 적은 곳</b><span>조회·검색은 높지만 외부 방문 비율이 낮아요.</span></li>
              <li><b>방문에 비해 소비·숙박이 낮은 곳</b><span>외부 방문은 있지만 소비 또는 숙박 비율이 낮아요.</span></li></ul>
          </section>
          <section><span className="candidate-method-number">03</span><h4>유형을 고르게 담아 최대 4곳</h4>
            <p>유형별 대표를 한 곳씩 먼저 뽑고, 남은 자리는 점수가 높은 후보로 채워요.</p>
            <span className="candidate-method-count">현재 조건 충족 {result.data.eligible_count}곳 → 최종 후보 {candidates.length}곳</span>
          </section>
        </div>
        <details className="candidate-method-technical"><summary>수치 기준과 계산 방법</summary>
          <dl>
            <div><dt>활성 지역</dt><dd>외지인+외국인 방문·소비가 각각 부산 상위 25%이며 중앙값 초과, 같은 월의 소비/방문 수와 숙박자 비율이 중앙값 이상이어야 해요. 숙박자 비율·숙박업소·음식점에 중앙값보다 20% 이상 낮은 지표가 없고, 공통 월의 방문·소비 자료도 모두 있어야 해요.</dd></div>
            <div><dt>후보 유형</dt><dd>관광자원형은 관광지 수가 부산 중앙값 이상이고 관심 또는 검색이 중앙값의 80% 미만인 곳이에요. 관심형은 관심 또는 검색이 중앙값 이상이고 외부 방문 비율은 중앙값 미만, 방문 규모는 상위 25% 미만인 곳이에요. 소비·숙박형은 외부 방문 규모 또는 비율이 중앙값 이상이고 소비/방문 수 또는 숙박자 비율이 비교 기준의 80% 미만인 곳이에요.</dd></div>
            <div><dt>비교 기준</dt><dd>선정에는 부산 중앙값을 사용해요. 소비·체류 격차는 같은 군집이 3곳 이상이면 군집과 부산 중앙값 중 높은 값, 그보다 작으면 부산 중앙값과 비교해요. 왼쪽 취약요인 그래프는 별도로 부산 구·군 산술평균과 비교해요.</dd></div>
            <div><dt>후보 점수</dt><dd>자원·관심·방문 기반 50% + 해당 연결 격차 50%예요. 기반은 부산 상위 25% 기준값 대비 비율, 격차는 비교 중앙값 대비 부족 비율을 각각 0–1로 제한해요. 여러 유형이면 최고 점수를 쓰고, TOP 순서도 이 점수로 정해요.</dd></div>
            <div><dt>대표 배정</dt><dd>지역을 중복으로 뽑지 않고 최대한 다양한 유형을 포함한 조합 중 유형별 점수 합이 높은 조합을 선택해요. 동점은 구·군 코드 순이에요. 비어 있는 유형 자리는 다른 후보로 채우고, 적격자가 부족하면 4곳을 억지로 채우지 않아요.</dd></div>
            <div><dt>분석 자료</dt><dd>{result.data.months[0]}–{result.data.months.at(-1)} 중 공통 수집 {result.data.months.length}개월 기준이에요. 외부 방문은 외지인+외국인이며 비율 분모는 전체 방문 수예요. 관심·검색은 실제 수집 월평균으로 비교하며 최소 3개월(분석 기간이 더 짧으면 해당 월 수)의 자료가 필요해요.</dd></div>
          </dl>
          <p>조회·검색은 실제 방문 수와 다르고, 소비/방문 수는 개인별 지출액이 아니에요. 시설 수는 현재 자료 기준이며 낮은 값만으로 공급 부족을 단정하지 않아요. 이 선정 결과는 미래 성장률 예측이 아니에요.</p>
        </details>
      </details>
      {selected && <CandidateAssistant key={`${selected.sgg_cd}:${p.year}`} region={selected} year={p.year} clusterName={typeName(selected.cluster)}/>}
    </>}
  </>;
}
