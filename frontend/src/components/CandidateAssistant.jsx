import { useCallback, useEffect, useRef, useState } from 'react';
import { getCandidateAssistance } from '../api/dashboard';
import { DiagnosisAnswer } from './RegionDiagnosisAssistant';
import LoadingIndicator from './LoadingIndicator';
import './CandidateAssistant.css';

const modes = [
  { id: 'data', title: '지역 탐색', icon: 'database', description: '수치·추이·관광지 자세히 보기',
    heading: '지역 데이터를 더 자세히 살펴보세요.', prompts: [
      { label: '방문과 소비가 따로 움직일까?', question: '선택 지역에서 외부 방문과 외부 관광소비가 서로 다르게 움직인 기간이 있는지 찾아 줘. 같은 방문자 유형과 두 지표 모두 수집된 월을 맞춰 전년 동월 대비 변화로 비교하고, 엇갈림이 없으면 없다고 해 줘. 관측 사실과 가능한 해석을 구분해 줘.' },
      { label: '내국인·외국인 관심 차이는?', question: '선택 지역의 내국인 콘텐츠와 외국어권 콘텐츠에서 관심 관광지 구성이 어떻게 다른지 비교해 줘. 양쪽 상위 관광지 중 공통인 곳과 한쪽에서 두드러지는 곳을 실제 명칭과 수치로 설명해 줘. 콘텐츠 언어 구분을 실제 조회자의 국적이나 현장 방문으로 단정하지 마.' },
      { label: '특정 관광지에 관심이 쏠릴까?', question: '선택 지역의 콘텐츠 조회와 관광지 내비 검색이 특정 장소에 집중되는지 각각 따로 살펴봐 줘. 자료에 있는 장소별 전체 합계를 조회해 상위 장소의 비중을 계산하고, 수집된 자료 안의 집중도라고 명시해 줘. 콘텐츠 조회와 검색을 합산하거나 실제 관광객의 방문 집중도로 표현하지 마.' },
      { label: '비슷한 지역과 다른 점은?', question: '같은 군집에 속한 지역과 비교했을 때 선택 지역에서 특히 두드러지는 차이 2~3개를 찾아 줘. 군집 이름을 반복하는 대신 실제 수치로 차이를 설명하고, 같은 군집 비교 대상이 없으면 부산 구군과 비교한다고 밝혀 줘. 낮은 수치만으로 문제나 공급 부족이라고 단정하지 마.' },
      { label: '비수기에도 방문할까?', question: '선택 지역의 외부 방문이 특정 계절에 몰리는지, 비수기에도 유지되는지 월별 자료로 확인해 줘. 가능하면 최근 3개년의 공통 수집 월을 추가 조회하고 특정 연도의 일회성 변화와 반복되는 계절성을 구분해 줘. 자료가 부족하면 계절성을 확정하지 마.' },
    ] },
  { id: 'plan', title: '활성화 방안', icon: 'spark', description: '지역 특성에 맞는 지원 방향',
    heading: '어떤 방향으로 활성화할까요?', prompts: ['우선 지원할 과제는?', '관심 관광지와 상권을 연결하려면?', '실행 단계를 구체적으로 정리해 줘.'] },
  { id: 'consult_city', title: '부산 구군 정책 상담', icon: 'document', description: '부산 16개 구·군 비교·우선순위',
    heading: '부산의 어떤 지역을 지원할까요?', intro: '아래에서 주제를 선택하면 부산 16개 구·군을 비교해 검토합니다.', prompts: [] },
  { id: 'cluster_policy', title: '군집별 정책 상담', icon: 'document', description: '군집 특성에 맞는 공동 지원 방향',
    heading: '군집별 정책 방향을 살펴보세요.', prompts: [
      { label: '필요 정책 파악', question: '필요 정책 파악: 선택 연도의 실제 군집별로 소속 구군, 주요 특성 한 줄, 필요한 정책 2~3개와 짧은 이유만 정리해 줘. 실행계획이나 긴 진단은 덧붙이지 마.' },
      { label: '군집 내 지원 차이', question: '군집 내 지원 차이: 같은 군집이어도 구군별로 어떤 지원을 달리해야 하는지 실제 지표 차이를 바탕으로 정리해 줘. 각 군집에서 차이가 두드러지는 구군의 이름, 달리 필요한 지원, 짧은 이유만 보여 줘. 구성원이 한 곳이면 비교할 다른 구군이 없다고 밝혀 줘.' },
      { label: '공동 추진 정책', question: '공동 추진 정책: 군집 특성을 바탕으로 여러 구군이 함께 추진할 수 있는 정책을 제안해 줘. 참여할 구군, 공동 과제, 각 구군의 역할을 짧게 정리해 줘. 같은 군집이라는 이유만으로 인접성이나 기존 협약을 가정하지 말고, 실행 여건이 확인되지 않은 공동 동선·축제는 단정하지 마.' },
    ] },
  { id: 'consult', title: '선택 구군 정책 상담', icon: 'document', description: '선택 지역에 맞는 정책 검토',
    heading: '선택한 지역에 어떤 정책이 맞을까요?', intro: '아래에서 주제를 선택하면 이 지역의 근거와 지원 방향을 살펴봅니다.', prompts: [] },
];

const policyGroups = [
  { tone: 'investment', topics: ['관광 투자 우선 지역 선정'] },
  { tone: 'infrastructure', topics: ['관광 인프라 개선 지역 선정', '대중교통 개선 지역 선정', '숙박 시설 확충'] },
  { tone: 'commerce', topics: ['미식 관광 특화 지역 선정'] },
  { tone: 'contents', topics: ['신규 관광지 개발', '신규 축제 개최 지역 선정'] },
  { tone: 'cooperation', topics: ['구·군 공동 관광 마케팅'] },
];
const districtPolicyGroups = [
  { tone: 'cooperation', topics: ['관광 자원 활용방안'] },
  { tone: 'investment', topics: ['관광 활성화 예산 우선순위 선정'] },
];
const emptyMessages = [];

function MenuIcon({ type }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'database' ? <><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v7c0 4 14 4 14 0V5M5 12v7c0 4 14 4 14 0v-7"/></>
      : type === 'document' ? <><path d="M14 3H6v18h12V7l-4-4Z M14 3v5h4M9 12h6M9 16h6"/></>
        : <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>}
  </svg>;
}

export default function CandidateAssistant({ region, year, clusterName }) {
  const [mode, setMode] = useState('data');
  const [sessions, setSessions] = useState({});
  const sessionsRef = useRef({});
  const initialRequests = useRef(new Set());
  const updateSession = useCallback((target, field, value) => {
    const previous = sessionsRef.current[target] ?? {};
    const nextValue = typeof value === 'function' ? value(previous[field]) : value;
    sessionsRef.current = { ...sessionsRef.current, [target]: { ...previous, [field]: nextValue } };
    setSessions(sessionsRef.current);
  }, []);
  const current = sessions[mode] ?? {};
  const isPolicy = mode === 'consult' || mode === 'consult_city';
  const isBusan = mode === 'consult_city' || mode === 'cluster_policy';
  const consultScope = isBusan ? 'busan' : 'district';
  const policyTopic = current.policyTopic ?? '';
  const setPolicyTopic = value => updateSession(mode, 'policyTopic', value);
  const draft = current.draft ?? '';
  const messages = current.messages ?? emptyMessages;
  const initial = current.initial;
  const pending = current.pending ?? false;
  const error = current.error ?? '';
  const failed = current.failed;
  const loading = !isPolicy && !initial && !error;
  const ready = isPolicy || Boolean(initial);
  const setDraft = value => updateSession(mode, 'draft', value);
  const setMessages = value => updateSession(mode, 'messages', previous => typeof value === 'function' ? value(previous ?? []) : value);
  const setPending = value => updateSession(mode, 'pending', value);
  const setError = value => updateSession(mode, 'error', value);
  const setFailed = value => updateSession(mode, 'failed', value);
  const [attempt, setAttempt] = useState(0);
  const body = useRef(null);
  const topicsContainer = useRef(null);
  const alive = useRef(true);
  const busy = useRef(new Set());
  const selected = modes.find(item => item.id === mode);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (mode === 'consult' || mode === 'consult_city' || sessionsRef.current[mode]?.initial || initialRequests.current.has(mode)) return;
    initialRequests.current.add(mode);
    getCandidateAssistance({ year, sggCd: region.sgg_cd, mode })
      .then(data => {
        if (!alive.current) return;
        updateSession(mode, 'initial', data);
        updateSession(mode, 'messages', [{ role: 'assistant', content: data.answer, data, mode: modes.find(item => item.id === mode).title }]);
        updateSession(mode, 'error', '');
      }).catch(failure => {
        if (alive.current) updateSession(mode, 'error', failure.message);
      }).finally(() => initialRequests.current.delete(mode));
  }, [year, region.sgg_cd, mode, attempt, updateSession]);
  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [messages, pending, error]);
  useEffect(() => {
    const elements = topicsContainer.current?.querySelectorAll('.candidate-policy-topics, .candidate-assistant-prompts') ?? [];
    const cleanups = Array.from(elements, element => {
      const onWheel = event => {
        if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientWidth : 1);
        const max = element.scrollWidth - element.clientWidth;
        if (max <= 0 || (delta > 0 && element.scrollLeft >= max - 1) || (delta < 0 && element.scrollLeft <= 0)) return;
        event.preventDefault();
        element.scrollLeft += delta;
      };
      element.addEventListener('wheel', onWheel, { passive: false });
      return () => element.removeEventListener('wheel', onWheel);
    });
    return () => cleanups.forEach(cleanup => cleanup());
  }, [mode]);
  const submit = async (question, retryRequest = null, scope = consultScope, topic = policyTopic) => {
    const text = question.trim();
    if (!text || loading || busy.current.has(mode)) return;
    const request = retryRequest ?? { year, sggCd: region.sgg_cd, mode, question: text,
      scope: isBusan ? 'busan' : isPolicy ? scope : 'district', topic: isPolicy ? topic : '',
      history: messages.filter(message => !isPolicy || (message.scope ?? 'district') === scope)
        .slice(-8).map(({ role, content }) => ({ role, content })) };
    busy.current.add(mode);
    if (!retryRequest) setMessages(previous => [...previous, { role: 'user', content: text, mode: selected.title, scope: request.scope }]);
    setDraft('');
    setPending(true);
    setError('');
    setFailed(null);
    try {
      const data = await getCandidateAssistance(request);
      if (alive.current) setMessages(previous => [...previous, { role: 'assistant', content: data.answer, data,
        mode: modes.find(item => item.id === request.mode).title, scope: request.scope }]);
    } catch (failure) {
      if (alive.current) { setError(failure.message); setFailed(request); }
    } finally {
      busy.current.delete(mode);
      if (alive.current) setPending(false);
    }
  };
  return <section className="card candidate-assistant" aria-label="AI 지역 정책 지원">
    <div className="candidate-assistant-header"><h3>AI 지역 정책 지원</h3><span>{isBusan ? '부산 16개 구·군' : region.sgg_nm} · {year}년</span></div>
    <div className="candidate-assistant-layout">
      <nav className="candidate-assistant-menu" aria-label="정책 지원 용도">
        {modes.map(item => <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>
          <span><strong>{item.title}</strong><small>{item.description}</small></span>
        </button>)}
        <div className="candidate-assistant-context"><span>함께 살펴볼 지역</span><strong>{isBusan ? '부산 16개 구·군' : region.sgg_nm}</strong>
          <small>{isBusan ? (mode === 'cluster_policy' ? '선택 연도 군집별 비교' : '구·군별 비교') : `${region.status_label} · ${clusterName ?? "유형 정보 없음"}`}</small>
        </div>
      </nav>
      <div className="candidate-assistant-main">
        <div className="candidate-assistant-mode"><strong>{selected.title}</strong></div>
        <div ref={body} className="candidate-assistant-conversation" role="log" aria-label="지역 정책 대화" aria-live="polite" aria-busy={loading || pending}>
          {loading && <LoadingIndicator label={mode === 'data' ? '선택 지역의 종합진단을 불러오고 있습니다.' : mode === 'cluster_policy' ? '군집별 정책 방향을 정리하고 있습니다.' : '선택 지역의 활성화 방안을 분석하고 있습니다.'}/>}
          {!loading && !messages.length && !error && <div className="candidate-assistant-welcome"><span className="candidate-assistant-symbol"><MenuIcon type={selected.icon}/></span>
            <h4>{selected.heading}</h4><p>{selected.intro ?? `${region.sgg_nm}의 군집 특성과 관광 데이터를 함께 살펴봅니다.`}</p>
          </div>}
          {messages.map((message, index) => <div className="candidate-assistant-turn" key={index}>
            {message.role === 'user' ? <div className="candidate-assistant-user"><p>{message.content}</p></div>
              : <div className="candidate-assistant-response"><DiagnosisAnswer content={message.content}/>
                {message.data?.sources?.length > 0 && <div className="candidate-assistant-sources">{message.data.sources.filter(source => /^https:\/\//.test(source.url)).map(source => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>)}</div>}
                {message.data?.queries?.length > 0 && <details className="candidate-assistant-evidence"><summary>SQL 조회 근거 ({message.data.queries.length})</summary>
                  {message.data.queries.map((query, queryIndex) => <pre key={queryIndex}>{query.sql}</pre>)}
                </details>}
              </div>}
          </div>)}
          {pending && <LoadingIndicator inline label="질문에 필요한 자료를 확인하고 있습니다."/>}
          {error && <div className="candidate-assistant-error" role="alert">{error}<button type="button" disabled={pending || loading} onClick={() => {
            if (failed) submit(failed.question, failed);
            else { setError(''); setAttempt(value => value + 1); }
          }}>다시 시도</button></div>}
        </div>
        <div ref={topicsContainer} className="candidate-assistant-actions">
        {isPolicy && <div className="candidate-policy-browser">
          <div className="candidate-policy-topics" data-policy-scope={consultScope} role="group" aria-label={selected.title}>
          {(consultScope === 'district' ? districtPolicyGroups : policyGroups).map(group => <div className={`candidate-policy-group is-${group.tone}`} key={group.tone}>
          {group.topics.map(topic => <button type="button" key={topic} aria-pressed={policyTopic === topic}
            title={topic === '관광 상권 지원 지역 선정' ? '음식점 및 지역 소상공인 지원' : topic}
            disabled={loading || pending || !ready} onClick={() => {
              setPolicyTopic(topic);
              submit(topic === '관광 자원 활용방안'
                ? `${year}년 ${region.sgg_nm}의 관심 관광지 자료를 기준으로 관광 자원 활용방안을 세워 줘. 내국인·외국어권 관심 관광지를 실제 명칭과 조회 수로 골라 관광지별 체험·코스·상권 연계를 제안하고, 마지막에는 상위 관광지 외에 상대적으로 덜 노출됐지만 활용을 검토할 만한 장소와 구체적인 활용방안을 설명해 줘. 적합성 판단이나 우선 추진안이 아니라 관광지별 활용 제안으로 답해 줘.`
                : topic === '관광 활성화 예산 우선순위 선정'
                ? `${year}년 ${region.sgg_nm}의 관광 활성화 예산 우선순위 선정을 해 줘. 이 구군 안에서 먼저 지원할 과제를 1~3순위로 정리하고, 각 과제의 지원 내용과 이유를 한 문장씩만 적어 줘. 적합성 판단이나 별도의 데이터 근거 항목, 긴 서론은 빼고 결과만 줘. 사업비 없이 금액이나 배분 비율은 만들지 마.`
                : consultScope === 'busan' && topic.includes('예산')
                ? `${year}년 부산 16개 구·군을 비교해 '${topic}'의 우선 검토 지역을 최대 3순위로 정리해 줘. 각 구군의 지원 과제와 핵심 이유만 한 줄씩 제시하고 별도의 적합성·근거 설명 항목이나 서론은 빼 줘. 사업비 없이 금액이나 배분 비율은 만들지 마.`
                : consultScope === 'busan'
                ? `${year}년 부산 16개 구·군 전체를 비교해 '${topic}'에 대해 상담해 줘. 우선 검토할 지역과 비교 근거, 지원 방향, 추가로 필요한 자료를 구분해 설명해 줘. 현재 지도에서 선택한 구군에 한정하지 마.`
                : `${year}년 자료를 기준으로 ${region.sgg_nm}의 '${topic}'에 대해 상담해 줘. 적합성 판단, 데이터 근거, 구체적인 지원 방향, 추가로 확인할 사항을 구분해 설명해 줘.${topic === '관광 상권 지원 지역 선정' ? ' 음식점과 지역 소상공인 지원을 중심으로 검토해 줘.' : ''}`, null, consultScope, topic);
            }}>{topic}</button>)}
          </div>)}
          </div>
        </div>}
        {!isPolicy && <div className="candidate-assistant-prompts">{selected.prompts.map(prompt => {
          const { label, question } = typeof prompt === 'string' ? { label: prompt, question: prompt } : prompt;
          return <button key={label} type="button" disabled={loading || pending || !ready} onClick={() => submit(question)}>{label}</button>;
        })}</div>}
        </div>
        <div className="candidate-assistant-toolbar">
          <button className="candidate-assistant-reset" type="button" onClick={() => {
            setMessages(initial ? [{ role: 'assistant', content: initial.answer, data: initial, mode: selected.title }] : []);
            setDraft(''); setError(''); setFailed(null);
            if (isPolicy) setPolicyTopic('');
          }} disabled={loading || pending || (messages.length <= (initial ? 1 : 0) && !draft && !error)}>채팅 초기화</button>
        </div>
        <form className="candidate-assistant-form" onSubmit={event => { event.preventDefault(); submit(draft); }}>
          <input aria-label="정책 지원 질문" value={draft} maxLength={2000} disabled={loading || pending || !ready} onChange={event => setDraft(event.target.value)} placeholder={`${mode === 'cluster_policy' ? '군집별 정책' : isBusan ? '부산 구·군 정책' : region.sgg_nm}에 대해 궁금한 내용을 입력하세요.`}/>
          <button type="submit" disabled={!draft.trim() || loading || pending || !ready}>질문하기 <span aria-hidden="true">↑</span></button>
        </form>
      </div>
    </div>
  </section>;
}
