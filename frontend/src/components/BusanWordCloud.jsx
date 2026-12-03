import { useEffect, useId, useState } from 'react';
import { layoutBusanWords } from '../utils/busanWordLayout';
import LoadingIndicator from './LoadingIndicator';

const colors = ['#929fcd', '#a0acd5', '#899bc9', '#aab5d9'];
const topColors = ['#6979d3', '#36adbb', '#7b85dc', '#7188c0', '#8a96dd'];
const format = new Intl.NumberFormat('ko-KR');

export default function BusanWordCloud({ words, unit, onHover }) {
  const id = useId();
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    const image = new Image();
    const loaded = new Promise((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('상어 이미지를 불러오지 못했습니다.'));
    });
    image.src = '/shark-mascot-generated.png';
    Promise.all([document.fonts.ready, loaded]).then(values => {
      if (active) setResult({ words, layout: layoutBusanWords(words, values[1]) });
    }).catch(() => {
      if (active) setResult({ words, error: true });
    });
    return () => { active = false; };
  }, [words]);
  if (result?.words !== words) return <LoadingIndicator label="상어 모양으로 관광지를 배치하는 중입니다."/>;
  if (result.error) return <p className="interest-cloud-message" role="alert">상어 이미지를 불러오지 못했습니다. 새로고침해 주세요.</p>;
  return <svg className="busan-word-cloud" viewBox="140 120 1240 800" aria-label="생성한 아기 상어 이미지로 구성한 관심 관광지 워드클라우드">
    <defs>
      <radialGradient id={`${id}-reading-area`}>
        <stop offset="0" stopColor="white" stopOpacity=".8"/>
        <stop offset=".65" stopColor="white" stopOpacity=".6"/>
        <stop offset="1" stopColor="white" stopOpacity="0"/>
      </radialGradient>
      <filter id={`${id}-clean-alpha`} colorInterpolationFilters="sRGB">
        <feComponentTransfer><feFuncA type="discrete" tableValues="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1"/></feComponentTransfer>
        <feColorMatrix type="matrix" values=".88 0 0 0 .12  0 .88 0 0 .12  0 0 .82 0 .18  0 0 0 1 0"/>
      </filter>
      <mask id={`${id}-silhouette`} maskUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1024" style={{ maskType: 'alpha' }}>
        <image href="/shark-mascot-generated.png" width="1536" height="1024" filter={`url(#${id}-clean-alpha)`}/>
      </mask>
    </defs>
    <g aria-hidden="true">
      <image href="/shark-mascot-generated.png" width="1536" height="1024" filter={`url(#${id}-clean-alpha)`}/>
      <ellipse cx="885" cy="555" rx="380" ry="240" fill={`url(#${id}-reading-area)`} mask={`url(#${id}-silhouette)`}/>
    </g>
    {result.layout.map(word => <text key={word.id} className={`interest-cloud-word${word.index < 5 ? ' is-top' : ''}`}
      transform={`translate(${word.x} ${word.y}) rotate(${word.angle})`} textAnchor="middle" dominantBaseline="central"
      fontSize={word.size} fontWeight={word.weight} fill={word.index < 5 ? topColors[word.index] : colors[word.index % colors.length]}
      tabIndex={0} aria-label={`${word.name}, ${unit} ${format.format(word.count)}건`}
      onMouseEnter={() => onHover(word)} onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(word)} onBlur={() => onHover(null)}>
      <title>{word.name} · {unit} {format.format(word.count)}건</title>{word.name}
    </text>)}
  </svg>;
}
