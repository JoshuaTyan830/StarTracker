import { useState } from 'react';

// The plot and table have the same column centres. Keep labels in the table so
// identical ranks remain readable even with five overlapping series.
export default function TrendLineChart({ blocks, axis, stage, highlightKey, onHoverKey }) {
  const [activeYear, setActiveYear] = useState(null);
  const values = blocks.flatMap(block => block.ranks[stage] ?? []).filter(v => v != null);
  const top = Math.min(...values);
  const step = Math.max(1, Math.ceil((Math.max(...values) - top) / 4));
  const ticks = Array.from({ length: 5 }, (_, i) => top + step * i);
  const x = index => (index + .5) * 100 / axis.length + '%';
  const y = value => (value - top) * 25 / step + '%';
  const active = blocks.some(b => b.item.key === highlightKey) ? highlightKey : null;
  const series = [...blocks].sort((a, b) => Number(a.item.key === active) - Number(b.item.key === active));

  return (
    <div className="trend" style={{ '--years': axis.length }} onMouseLeave={() => setActiveYear(null)}>
      <div className="trend-plot" aria-hidden="true">
        {ticks.map(value => <div key={value} className="trend-tick" style={{ top: y(value) }}><span>{value}%</span></div>)}
        {axis.map(year => (
          <div key={year} data-active={activeYear === year}
            onMouseEnter={() => setActiveYear(year)} onClick={() => setActiveYear(year)} />
        ))}
        <svg width="100%" height="100%">
          {series.map(({ item, color, ranks }) => (
            <g key={item.key} stroke={color} opacity={active && item.key !== active ? .17 : 1}>
              {ranks[stage]?.map((value, i, row) => value != null && (
                <g key={axis[i]}>
                  {row[i - 1] != null && <line x1={x(i - 1)} y1={y(row[i - 1])} x2={x(i)} y2={y(value)}
                    strokeWidth={active === item.key ? 3 : 2} />}
                  <circle cx={x(i)} cy={y(value)} r={activeYear === axis[i] ? 4.6 : 3.3} fill={color} stroke="white" />
                </g>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <table aria-label={'各學年度' + stage + '校排百分比'}>
        <thead><tr><th>學年</th>{axis.map(year => (
          <th key={year} data-active={activeYear === year} onMouseEnter={() => setActiveYear(year)}>{year}</th>
        ))}</tr></thead>
        <tbody>
          {blocks.map(({ item, color, ranks }) => (
            <tr key={item.key} style={{ '--series': color }} data-active={active === item.key}
              onMouseEnter={() => onHoverKey(item.key)} onMouseLeave={() => onHoverKey(null)}>
              <th scope="row">
                <button title={item.label} aria-label={'凸顯 ' + item.label} aria-pressed={active === item.key}
                  onBlur={() => onHoverKey(null)} onClick={() => onHoverKey(active === item.key ? null : item.key)}>
                  {item.anchor.dept_id}{item.anchor.is_extra_quota && ' 外'}
                </button>
              </th>
              {axis.map((year, i) => (
                <td key={year} data-active={activeYear === year} onMouseEnter={() => setActiveYear(year)}>
                  {ranks[stage]?.[i] != null ? ranks[stage][i] + '%' : <span className="muted">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
