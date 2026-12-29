import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { groupEvidenceLabel, getAdmittedTotal, getQuota } from '../../lib/deptUtils';
import { hasResult, prepareHistory } from '../../lib/departmentHistory';
import SideBySide from './SideBySide';
import RankCharts from './RankCharts';

const STORAGE_KEY = 'startracker.history.view';
function initialMode() {
  try { return sessionStorage.getItem(STORAGE_KEY) === 'compare'; }
  catch { return false; }
}

export default function DepartmentHistory({
  archive, loading, screening, anchorId, availableYears, referenceYear, referenceRequirements, gsatStats, userScores,
}) {
  const [all,setAll] = useState(false);
  const [expanded,setExpanded] = useState([]);
  const [compare,setCompare] = useState(initialMode);
  const pane = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const scrollY = useRef(0);
  const model = useMemo(() => prepareHistory(archive, {referenceYear, referenceRequirements, gsatStats, userScores}),
    [archive, referenceYear, referenceRequirements, gsatStats, userScores]);
  const {years, points} = model;
  const mixed = !screening && years.some(y=>y.screening);
  const visible = all ? years : years.slice(0,5);
  function toggle(year) {
    setExpanded(current => current.includes(year) ? current.filter(y=>y!==year) : [...current,year]);
  }
  function switchMode(next, year) {
    if (next===compare) return;
    if (next) {
      scrollY.current = pane.current.scrollTop;
      if (year != null) setAnchor(year);
    }
    try { sessionStorage.setItem(STORAGE_KEY, next?'compare':'overview'); }
    catch { /* The view still works when browser storage is unavailable. */ }
    setCompare(next);
  }
  useLayoutEffect(()=>{
    pane.current.scrollTop = compare ? 0 : scrollY.current;
  },[compare]);

  return <section className="past" ref={pane} aria-label="歷年資料">
    <header className="row lead">
      <h3>歷年{screening?'篩選':mixed?'招生':'錄取'}標準</h3>
      {years.length>1 && <div className="switch" role="group" aria-label="歷年顯示方式">
        <button aria-pressed={!compare} onClick={()=>switchMode(false)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3H14 M2 8H14 M2 13H14"/></svg>歷年總覽</button>
        <button aria-pressed={compare} onClick={()=>switchMode(true)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2V14 M8 2V14 M13 2V14"/></svg>比序對照</button>
      </div>}
    </header>
    {loading && <p role="status">歷年資料載入中…</p>}
    {!loading && !years.length && <p role="status">查無此校系的歷年資料。</p>}
    {years.length>0 && <>
      {compare && years.length>1 ? (
        <SideBySide model={model} initialYear={anchor} onYearChange={setAnchor} referenceYear={referenceYear} />
      ) : <>
        {mixed && <p className="legend">第八類學群列出通過篩選人數，其他學年列出分發錄取人數。</p>}
        <div className={'matrix'+(screening?' screening':'')}>
          <div className="columns matrix-title">
            <span>學年</span><span>名額</span><span>{screening?'通過':mixed?'人數':'錄取'}</span>
            <span>{screening?'篩選':mixed?'篩選／一輪':'一輪'}校排</span>{!screening&&<span>二輪校排</span>}<span className="more">後續比序</span><span/>
          </div>
          {visible.map(row => <OverviewRow key={row.year} row={row} open={expanded.includes(row.year)}
            toggle={()=>toggle(row.year)} compare={years.length>1 ? ()=>switchMode(true,row.year) : null}
            screening={screening} mixed={mixed} anchorId={anchorId} referenceYear={referenceYear} />)}
        </div>
        <div className="below">
          <p className="legend">點學年看完整比序。— 表示未列數值。</p>
          {years.length>5 && <button className="all" onClick={()=>setAll(!all)}>{all?'只看近 5 筆':'看全部 '+years.length+' 年'} {all?'↑':'↓'}</button>}
        </div>
      </>}
      {points.length>0 && <RankCharts rows={years} availableYears={availableYears} />}
      {years.some(row=>row.pass!=null || row.requirements.some(r=>r.equivalent!=null)) &&
        <details className="legend"><summary>檢定與等值級分說明</summary>
          <p>通過標示僅涵蓋學測與英聽檢定。有換算資料時，依累積人數百分比取最接近的 {referenceYear} 學年級分，再與輸入成績比對。111 學年起數學 A、B 分科換算。</p>
        </details>}
    </>}
  </section>;
}

function OverviewRow({row, open, toggle, compare, screening, mixed, anchorId, referenceYear}) {
  const {year, data, requirements, practical, criteria, rounds, point, followUps, pass} = row;
  const source = groupEvidenceLabel(data.group_source);
  const hasExtra = followUps.some(list => list.length>0);
  return <>
    <button className="columns record" aria-expanded={open} onClick={toggle}>
      <b>{year}</b><span>{getQuota(data)}</span><span>{mixed && (row.screening?'通過':'錄取')}{getAdmittedTotal(data)}</span>
      {(screening?[1]:[1,2]).map(i=>{
        const v=point?.['round'+i];
        return <span key={i} className={v==null?'missing':'r'+i}>{v==null?'—':v+'%'}</span>;
      })}
      <span className={'more'+(hasExtra?'':' empty')}>
        {hasExtra?followUps.map((rows,index)=>{
          if (!rows.length) return null;
          const long = rows.length>2;
          const label = rows.slice(0,long?1:2).map(c=>c.item.replace(/^學測/,'')+' '+c['round'+(index+1)]).join('、');
          return <span key={index}>{index===1?'二輪 ':''}{label}{long&&<strong className="depth">至第 {rows.at(-1).order} 項</strong>}</span>;
        }):'—'}
      </span>
      <span className="arrow" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.6" fill="none"/></svg></span>
    </button>
    {open && <div className="detail">
      {compare && <button className="jump" onClick={compare}>從 {year} 年開始對照 →</button>}
      <p className="meta">{data.dept_id}{anchorId && data.dept_id!==anchorId && '（代碼變更）'} · {data.group||'未知學群'}{source&&' · '+source}</p>
      {pass!=null && <p>{pass?'通過':'未通過'}學測與英聽檢定</p>}
      <p>{requirements.length ? requirements.map(r=>r.subject+' '+r.label+(r.equivalent!=null?' ≈ '+referenceYear+' 年 '+r.equivalent+' 級分':'')).join('、') : '未列學測或英聽檢定'}</p>
      {practical.length>0 && <p>術科 · {practical.map(p=>p.item+' '+p.label).join('、')}</p>}
      {data.practical_notes && <p>{data.practical_notes}</p>}
      <table aria-label={year+' 學年比序'}><thead><tr><th>順位</th><th>比序項目</th>
        {rounds.map(i=><th key={i}>{row.screening?'通過':i===1?'一輪':'二輪'}{data['admitted_round'+i]!=null?'（'+data['admitted_round'+i]+' 人）':''}</th>)}
      </tr></thead><tbody>
        {criteria.map(c=><tr key={c.order}><td>{c.order}</td><td>{c.item}</td>{rounds.map(i=><td key={i}>{hasResult(c['round'+i])?c['round'+i]:'—'}</td>)}</tr>)}
      </tbody></table>
    </div>}
  </>;
}
