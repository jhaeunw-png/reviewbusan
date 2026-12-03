import { useId, useLayoutEffect, useRef, useState } from 'react';
import LoadingIndicator from './LoadingIndicator';
import useRegionDiagnosis from '../hooks/useRegionDiagnosis';
import { getRegionDiagnosis } from '../api/dashboard';
import './RegionDiagnosisAssistant.css';

const suggestions = [
  ['전년 대비 변화', '전년과 비교해 방문자와 관광소비가 어떻게 달라졌는지 분석해 줘.'],
  ['월별 방문 흐름', '월별 방문 추이에서 계절적 특징과 최근 변화를 찾아 줘.'],
  ['유사 지역 비교', '같은 군집의 지역과 비교해서 강점과 보완할 점을 알려 줘.'],
];

export function DiagnosisAnswer({ content }) {
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) blocks.push(<p key={blocks.length}>{paragraph.join('\n')}</p>);
    paragraph = [];
  };
  const lines = content.split('\n');
  for (const [index, line] of lines.entries()) {
    const text = line.trim();
    const title = text.replace(/^#{1,4}\s+/, '').replace(/^\*\*(.+)\*\*:?$/, '$1')
      .replace(/^\d+[.)]\s*/, '').replace(/[:：]$/, '').trim();
    const nextText = lines.slice(index + 1).find(value => value.trim())?.trim() ?? '';
    const plainHeading = text.length > 0 && text.length <= 60 && (index === 0 || !lines[index - 1].trim())
      && nextText.length >= 80 && !/[.!?。]$/.test(text) && !/^(?:[-*•]|\d+[.)]|https?:\/\/)/.test(text);
    const isTitle = /^(종합\s*진단|현재\s*관광\s*특성|관광\s*취약\s*요인|발전\s*가능성|우선\s*검토\s*과제|최근\s*변화|강점\s*(?:및|과)?\s*개선\s*과제|검토할?\s*방향|지역\s*판단|우선\s*지원\s*방향|실행\s*방안|적합성\s*판단|데이터\s*근거|지원\s*방향|추가\s*확인\s*사항|활용할\s*지역\s*자원|우선\s*활성화\s*방향|성과\s*확인)$/.test(title)
      || /^(활용할\s*관심\s*관광지|관광지별\s*활용방안|덜\s*알려진\s*관광지\s*활용방안)$/.test(title)
      || /^#{1,4}\s+/.test(text) || /^\*\*[^*]+\*\*:?$/.test(text) || plainHeading;
    if (!text || isTitle) flush();
    if (isTitle) blocks.push(<h4 key={blocks.length}>{title}</h4>);
    else if (text) paragraph.push(line);
  }
  flush();
  return <div className="region-assistant-answer">{blocks}</div>;
}

export default function RegionDiagnosisAssistant({ year, sggCd, visitor }) {
  const id = useId();
  const requestPending = useRef(false);
  const body = useRef(null);
  const [question, setQuestion] = useState('');
  const { data, loading, error, retry } = useRegionDiagnosis({ year, sggCd, visitor });
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const [chatError, setChatError] = useState('');
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [data, messages, pending, chatError]);
  const sendQuestion = async value => {
    const text = value.trim();
    if (!text || !data || requestPending.current) return;
    requestPending.current = true;
    const history = [{ role: 'assistant', content: data.answer }, ...messages.slice(-6)]
      .map(({ role, content }) => ({ role, content }));
    setMessages(current => [...current, { role: 'user', content: text }]);
    setQuestion('');
    setPending(true);
    setChatError('');
    try {
      const answer = await getRegionDiagnosis({ year, sggCd, visitor }, { question: text, history });
      setMessages(current => [...current, { role: 'assistant', content: answer.answer }]);
    } catch (failure) {
      setChatError(failure.message);
      setQuestion(text);
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  };
  return <section className="card region-diagnosis-assistant" aria-labelledby={`${id}-title`}>
    <div className="region-assistant-heading">
      <h3 id={`${id}-title`}>AI 지역 진단</h3>
    </div>
    <div ref={body} className="region-assistant-body" aria-busy={loading || pending}>
      {loading && <LoadingIndicator label="종합진단을 불러오는 중입니다."/>}
      {error && <div className="region-assistant-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
      {data && <>
        <DiagnosisAnswer content={data.answer}/>
        {data.queries?.length > 0 && <details className="region-assistant-evidence"><summary>추가 조회 근거 ({data.queries.length})</summary>
          {data.queries.map((query, index) => <pre key={index}>{query.sql}</pre>)}
        </details>}
        {messages.map((message, index) => message.role === 'user'
          ? <div key={index} className="region-assistant-question">{message.content}</div>
          : <DiagnosisAnswer key={index} content={message.content}/>)}
        {pending && <LoadingIndicator inline label="추가 분석 중입니다."/>}
        {chatError && <p className="region-assistant-error" role="alert">{chatError}</p>}
      </>}
    </div>
    <div className="region-assistant-toolbar">
      <div className="region-assistant-suggestions" aria-label="진단 질문 예시">
        {suggestions.map(([label, text]) => <button key={label} type="button" disabled={!data || pending}
          onClick={() => sendQuestion(text)}>{label}</button>)}
      </div>
      <button className="region-assistant-reset" type="button"
        disabled={pending || (!messages.length && !question && !chatError)} onClick={() => {
          if (requestPending.current) return;
          setMessages([]);
          setQuestion('');
          setChatError('');
        }}>채팅 초기화</button>
    </div>
    <form className="region-assistant-form" onSubmit={event => {
      event.preventDefault();
      sendQuestion(question);
    }}>
      <label className="region-assistant-input-label" htmlFor={`${id}-question`}>지역 진단 질문</label>
      <input id={`${id}-question`} value={question} onChange={event => setQuestion(event.target.value)}
        placeholder="진단 결과에 대해 추가로 질문하세요." autoComplete="off" maxLength={2000} disabled={!data || pending}/>
      <button type="submit" disabled={!question.trim() || !data || pending}>질문하기 <span aria-hidden="true">↑</span></button>
    </form>
  </section>;
}
