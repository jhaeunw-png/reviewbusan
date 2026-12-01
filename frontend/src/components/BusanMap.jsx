import { useRef, useState } from 'react';
import districts from '../data/busanDistricts.json';
import './BusanMap.css';

const labelPositions = {
  '사하구': [306, 574],
  '서구': [369, 556],
  '중구': [404, 524],
  '연제구': [467, 393],
  '수영구': [532, 431],
};

/**
 * selectedRegion: district name or five-digit code.
 * regionColors: { '해운대구': '#7b87ee', '26710': '#43b6bd' }.
 * onSelect(name, code): called on click, Enter or Space.
 * Selection uses an outline so the supplied district color is preserved.
 */
export default function BusanMap({
  selectedRegion,
  onSelect,
  regionColors = {},
  regionDescriptions = {},
  regionTooltips = {},
  defaultColor = '#c9d6ff',
  selectedColor,
  selectedBorderColor = '#344f9c',
  labelColor = '#334c7d',
  showLabels = true,
  legend,
  className = '',
  viewBox = '-18 -18 836 793',
}) {
  const container = useRef(null);
  const [hovered, setHovered] = useState(null);
  const showTooltip = (event, code, name) => {
    const bounds = container.current.getBoundingClientRect();
    const target = event.currentTarget.getBoundingClientRect();
    const clientX = event.clientX ?? target.left + target.width / 2;
    const clientY = event.clientY ?? target.top + target.height / 2;
    const rich = Boolean(regionTooltips[code] ?? regionTooltips[name]);
    setHovered({ code, name,
      rich,
      x: rich ? Math.max(12, Math.min(clientX + 12, window.innerWidth - 312)) : Math.max(0, Math.min(clientX - bounds.left + 12, bounds.width - 240)),
      y: rich ? Math.max(12, Math.min(clientY + 14, window.innerHeight - 330)) : Math.max(0, Math.min(clientY - bounds.top + 14, bounds.height - 74)),
    });
  };
  const isSelected = ({ name, code }) => selectedRegion === name || selectedRegion === code;
  const orderedDistricts = [...districts].sort((a, b) => Number(isSelected(a)) - Number(isSelected(b)));

  return (
    <div ref={container} className={`busan-map ${className}`} onMouseLeave={() => setHovered(null)}>
      <svg viewBox={viewBox}>
        {orderedDistricts.map((district) => {
          const { name, code, path } = district;
          const selected = isSelected(district);
          const color = regionColors[code] ?? regionColors[name] ?? defaultColor;
          const description = regionDescriptions[code] ?? regionDescriptions[name] ?? name;

          return (
            <path
              key={code}
              className={`busan-map-district${selected ? ' is-selected' : ''}`}
              d={path}
              fill={selected && selectedColor ? selectedColor : color}
              fillRule="evenodd"
              stroke={selected ? selectedBorderColor : '#fff'}
              strokeWidth={selected ? 2 : 1}
              vectorEffect="non-scaling-stroke"
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`${description}${onSelect ? ' 선택' : ''}`}
              aria-pressed={onSelect ? selected : undefined}
              onClick={() => onSelect?.(name, code)}
              onMouseEnter={event => showTooltip(event, code, name)}
              onMouseMove={event => showTooltip(event, code, name)}
              onMouseLeave={() => setHovered(null)}
              onFocus={event => showTooltip(event, code, name)}
              onBlur={() => setHovered(null)}
              onKeyDown={(event) => {
                if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  onSelect(name, code);
                }
              }}
            >
            </path>
          );
        })}
        {showLabels && districts.map((district) => {
          const [x, y] = labelPositions[district.name] ?? district.label;
          return (
            <text key={district.code} x={x} y={y} className="busan-map-label" fill={labelColor} textAnchor="middle" dominantBaseline="central" aria-hidden="true">
              {district.name}
            </text>
          );
        })}
      </svg>
      {hovered && <div className={`busan-map-tooltip${hovered.rich ? ' busan-map-tooltip-rich' : ''}`} role="tooltip" style={{ left: hovered.x, top: hovered.y }}>
        {regionTooltips[hovered.code] ?? regionTooltips[hovered.name] ?? regionDescriptions[hovered.code] ?? regionDescriptions[hovered.name] ?? hovered.name}
      </div>}
      {legend && (
        <div className="busan-map-legend" aria-label={`${legend.lowLabel}부터 ${legend.highLabel}까지 색상 범례`}>
          <span className="busan-map-legend-label">
            <i style={{ backgroundColor: legend.startColor }} aria-hidden="true" />
            {legend.lowLabel}
          </span>
          <span className="busan-map-legend-scale" style={{ background: `linear-gradient(to right, ${legend.startColor}, ${legend.endColor})` }} aria-hidden="true" />
          <span>{legend.highLabel}</span>
        </div>
      )}
    </div>
  );
}
