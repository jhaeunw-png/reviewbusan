import { useId, useMemo } from 'react';
import { layoutInterestBubbles } from '../utils/interestBubbleLayout';

const palette = [
  ['#7c88e3', '#6572d4'], ['#d3d0ff', '#bdb9f4'], ['#b1e8ef', '#95d6e4'],
  ['#dfccff', '#cab1f3'], ['#c3dcff', '#a5c7f4'], ['#c8edf9', '#a8dced'], ['#bcecdf', '#9bd9ca'],
];
const format = new Intl.NumberFormat('ko-KR');

function labelLines(name) {
  const characters = Array.from(name);
  if (characters.length <= 4) return [name];
  const length = Math.ceil(Math.min(characters.length, 21) / Math.min(3, Math.ceil(characters.length / 4)));
  return [characters.slice(0, length).join(''), characters.slice(length, length * 2).join(''),
    characters.slice(length * 2, length * 3).join('') + (characters.length > 21 ? '…' : '')].filter(Boolean);
}

export default function InterestBubbleChart({ words, unit, onHover }) {
  const id = useId().replaceAll(':', '');
  const circles = useMemo(() => layoutInterestBubbles(words), [words]);
  return <svg className="interest-bubble-chart" viewBox="0 0 1000 400" role="group" aria-label={`관심 관광지 상위 ${circles.length}곳, 버블 면적은 ${unit} 수에 비례합니다.`}>
    <defs>
      {palette.map(([start, end], index) => <linearGradient key={index} id={`${id}-bubble-${index}`} x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor={start}/><stop offset="1" stopColor={end}/>
      </linearGradient>)}
      <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#cdeefa"/><stop offset=".6" stopColor="#e2f4fc"/><stop offset="1" stopColor="#fff"/>
      </linearGradient>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#f5f7ff"/><stop offset="1" stopColor="#fff"/>
      </linearGradient>
      <linearGradient id={`${id}-cloud`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#d7e8ff"/><stop offset="1" stopColor="#eef7ff"/>
      </linearGradient>
    </defs>
    <g aria-hidden="true" pointerEvents="none">
      <rect x="0" y="12" width="1000" height="376" rx="24" fill={`url(#${id}-sky)`}/>
      <g fill={`url(#${id}-cloud)`}>
        <path d="M66 64Q69 49 86 50Q92 31 114 38Q128 9 151 19Q168 25 171 40Q194 32 206 47Q216 48 220 64Z"/>
        <path d="M846 75Q850 60 867 62Q875 39 896 44Q914 45 918 62Q936 55 947 75Z"/>
        <path d="M24 108Q28 95 42 97Q49 79 66 85Q79 87 82 98Q99 94 105 108Z" opacity=".7"/>
      </g>
      <g fill="#9bbfe9">
        <path d="M767 46Q780 32 798 45Q799 25 820 25Q807 32 806 49L800 53Q786 42 767 46Z"/>
        <path d="M767 46L775 37L781 41Z" fill="#5a7fb4"/>
        <path d="M813 25L820 25L815 30Z" fill="#5a7fb4"/>
        <path d="M824 85Q835 75 845 83Q849 69 863 71Q853 77 852 86L846 89Q835 81 824 85Z" opacity=".8"/>
      </g>
      <path d="M12 146Q31 124 47 126Q66 102 88 121Q110 121 134 146Z" fill="#bed7f5"/>
      <path d="M33 146L66 117L86 140L103 131L127 146Z" fill="#a8c8ef" opacity=".5"/>
      <g fill="#bdd6f8">
        <path d="M905 146V108H922V146M928 146V84H948V146M954 146V117H969V146M976 146V128H990V146"/>
        <path d="M887 146V126H899V146" opacity=".65"/>
      </g>
      <path d="M933 94V98M941 94V98M933 106V110M941 106V110M933 118V122M941 118V122M911 117V121M916 130V134M960 126V130" stroke="#f6fbff" strokeWidth="2"/>
      <path d="M0 146H1000V376Q1000 388 976 388H24Q0 388 0 376Z" fill={`url(#${id}-sea)`}/>
      <g fill="none" stroke="#81ace5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M65 124H935" strokeWidth="5"/>
        <path d="M65 132H935" strokeWidth="2" opacity=".6"/>
        <path d="M290 42V146M310 42V146M690 42V146M710 42V146" strokeWidth="6"/>
        <path d="M290 78V69Q300 52 310 69V78M690 78V69Q700 52 710 69V78" strokeWidth="3"/>
        <path d="M60 120Q175 120 290 44Q300 59 310 44Q500 181 690 44Q700 59 710 44Q825 120 940 120" strokeWidth="2.5"/>
        {Array.from({ length: 27 }, (_, index) => {
          const x = 80 + index * 32;
          const t = (x - 310) / 380;
          const y = x < 290 ? 120 - 76 * ((x - 60) / 230) ** 2
            : x > 710 ? 120 - 76 * ((940 - x) / 230) ** 2
              : 44 + 274 * t * (1 - t);
          if ((x > 290 && x < 310) || (x > 690 && x < 710)) return null;
          return <path key={x} d={`M${x} ${Math.min(120, Math.max(44, y))}V122`} strokeWidth="1.2" opacity=".7"/>;
        })}
        <path d="M180 133V146M820 133V146" strokeWidth="5" opacity=".65"/>
      </g>
      <g fill="#a9caef">
        <rect x="281" y="142" width="38" height="6" rx="2"/>
        <rect x="681" y="142" width="38" height="6" rx="2"/>
      </g>
      <path d="M281 150H319L314 186H286ZM681 150H719L714 186H686Z" fill="#9ac7ed" opacity=".15"/>
      <g fill="#fff" opacity=".3">
        <path d="M0 216C150 188 254 245 415 222S767 191 1000 216V230C768 204 585 261 415 236S149 206 0 231Z"/>
        <path d="M0 307C193 273 326 325 518 306S821 283 1000 308V320C822 300 683 332 518 321S188 292 0 323Z"/>
      </g>
    </g>
    {circles.map((word, index) => {
      const radius = word.radius;
      const lines = labelLines(word.name);
      const fontSize = Math.min(index === 0 ? 32 : 25, radius * 1.5 / Math.max(...lines.map(line => Array.from(line).length)), radius * 1.4 / (lines.length * 1.2));
      const showName = fontSize >= 13;
      const colorIndex = index === 0 ? 0 : 1 + (index - 1) % (palette.length - 1);
      return <g key={word.id ?? word.name} className="interest-bubble" tabIndex={0} role="img"
        aria-label={`${index + 1}위 ${word.name}, ${unit} ${format.format(word.count)}건`}
        onPointerEnter={() => onHover(word)} onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(word)} onBlur={() => onHover(null)}
        onClick={() => onHover(word)} onKeyDown={event => { if (event.key === 'Escape') onHover(null); }}>
        <title>{`${index + 1}위 ${word.name} · ${unit} ${format.format(word.count)}건`}</title>
        <circle className="interest-bubble__body" cx={word.x} cy={word.y} r={radius} fill={`url(#${id}-bubble-${colorIndex})`} stroke="white" strokeWidth="2.5"/>
        {showName && <text x={word.x} y={word.y} textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight="700" fill={index === 0 ? '#fff' : '#173d69'} pointerEvents="none">
          {lines.map((line, lineIndex) => <tspan key={lineIndex} x={word.x} dy={lineIndex === 0 ? -(lines.length - 1) * fontSize * .6 : fontSize * 1.2}>{line}</tspan>)}
        </text>}
      </g>;
    })}
  </svg>;
}
