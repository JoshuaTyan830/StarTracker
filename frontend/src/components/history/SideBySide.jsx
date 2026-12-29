import { useLayoutEffect, useRef, useState } from 'react';
import { changedOrders, hasResult } from '../../lib/departmentHistory';
import { getAdmittedTotal, getQuota } from '../../lib/deptUtils';

export default function SideBySide({ model, initialYear, onYearChange, referenceYear }) {
  const { years, orders, subjects, practice } = model;
  const strip = useRef(null);
  const anchor = useRef(initialYear);
  const [count, setCount] = useState(2);
  const [start, setStart] = useState(0);
  const [requirements, setRequirements] = useState(false);
  const [hover, setHover] = useState(null);

  // Keep a full school year in view when switching from an expanded row or resizing.
  useLayoutEffect(() => {
    const node = strip.current;
    const resize = () => {
      const width = node.clientWidth;
      if (!width) return;
      const size = Math.min(years.length, width >= 580 ? 3 : width >= 293 ? 2 : 1);
      const target = years.findIndex(row => row.year === anchor.current);
      const first = Math.max(0, Math.min(years.length - size, target));
      node.style.setProperty('--shown', size);
      node.scrollLeft = Math.round(first * width / size);
      setCount(size);
      setStart(first);
      anchor.current = years[first].year;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    return () => observer.disconnect();
  }, [years]);

  function scrolled() {
    const node = strip.current;
    if (!node.clientWidth) return;
    const index = Math.round(node.scrollLeft * count / node.clientWidth);
    const first = Math.max(0, Math.min(years.length - count, index));
    anchor.current = years[first].year;
    onYearChange(years[first].year);
    setStart(first);
  }

  function step(by) {
    const node = strip.current;
    const first = Math.min(years.length - count, Math.max(0, start + by));
    node.scrollTo({
      left: first * node.clientWidth / count,
      behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    });
  }

  const shown = years.slice(start, start + count);
  const different = changedOrders(shown, orders);
  const showPass = years.some(y => y.pass != null);
  const extraRows = requirements ? subjects.length + practice.length : 0;
  const rowCount = 3 + orders.length + extraRows + Number(showPass);

  return (
    <div className="side">
      <div className="tools">
        <button className="req" aria-expanded={requirements} onClick={() => setRequirements(!requirements)}>
          {requirements ? '收起檢定 −' : '展開檢定 ＋'}
        </button>
        <div className="paging">
          <button aria-label="往較新學年" disabled={start === 0} onClick={() => step(-1)}>‹</button>
          <span aria-live="polite">{shown[0]?.year}{shown.length > 1 && ' – ' + shown.at(-1).year} 學年</span>
          <button aria-label="往較早學年" disabled={start + count >= years.length} onClick={() => step(1)}>›</button>
        </div>
      </div>
      <div className="strip" ref={strip} role="region" tabIndex={0} aria-label="逐年比序，可左右滑動"
        style={{ '--rows': rowCount }} onScroll={scrolled} onMouseLeave={() => setHover(null)}
        onKeyDown={event => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            step(event.key === 'ArrowRight' ? 1 : -1);
          }
        }}>
        {years.map(row => (
          <section key={row.year} className={'column' + (row.screening ? ' medicine' : '')}
            aria-label={row.year + ' 學年度'}>
            <div className="cap">
              <h4>{row.year} <span>學年</span></h4>
              <div>名額 {getQuota(row.data)} · {row.screening ? '通過' : '錄取'} {getAdmittedTotal(row.data)}</div>
            </div>
            {showPass && <div className="counts">檢定{row.pass == null ? '未評估' : row.pass ? '通過' : '未通過'}</div>}
            {requirements && subjects.map(subject => {
              const req = row.subjects[subject];
              return <div className="requirement" key={subject}>
                <span>{subject}</span><b>{req?.label ?? '—'}
                  {req?.equivalent != null && <small>≈ {referenceYear} 年 {req.equivalent} 級分</small>}
                </b>
              </div>;
            })}
            {requirements && practice.map(subject => (
              <div className="requirement" key={subject}><span>{subject}</span><b>{row.practice[subject] ?? '—'}</b></div>
            ))}
            <div className="crit hdr">
              <span>比序項目</span><span className="r1">{row.screening ? '通過' : '一輪'}</span>
              {!row.screening && <span className="r2">二輪</span>}
            </div>
            {orders.map(order => {
              const criterion = row.byOrder[order];
              const classes = 'crit' + (hover === order ? ' lit' : '') + (different.includes(order) ? ' diff' : '');
              return <div key={order} onMouseEnter={() => setHover(order)} className={classes}>
                <div className="item"><small>{order}</small><span>{criterion?.item || '—'}</span></div>
                {row.rounds.map(i => {
                  const value = criterion?.['round' + i];
                  if (!hasResult(value)) return <span key={i} className="na">—</span>;
                  const last = row.last[i - 1] === order;
                  return <span key={i} className={'val r' + i + (last ? ' last' : '')}>
                    {value}{last && <span className="sr-only">（最後比序）</span>}
                  </span>;
                })}
              </div>;
            })}
            <div className="counts">
              {row.rounds.map(i => {
                const n = row.data['admitted_round' + i];
                return <span key={i}>{row.screening ? '通過' : i === 1 ? '一輪' : '二輪'} {n == null ? '—' : n + ' 人'}</span>;
              })}
            </div>
          </section>
        ))}
      </div>
      <p className="legend">左右滑動比較 {years.length} 年。底色標出各輪最後比到的項目，— 表示未列數值。學測採當年級分。</p>
      {different.length > 0 && <p className="notice">第 {different.join('、')} 順位的比序項目因學年而異，請對照各欄科目。</p>}
    </div>
  );
}
