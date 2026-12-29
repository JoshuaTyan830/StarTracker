import { compactRequirementRows, compactPracticalRows } from '../../lib/historyUtils';
import { getQuota } from '../../lib/deptUtils';
import { getProspectusChanges } from '../../lib/prospectusChanges';

export default function CurrentProspectus({ year, data, previous, previousLoaded, noHistory }) {
  const changes = previous ? getProspectusChanges(previous, data) : [];
  const standards = compactRequirementRows(data.requirements);
  const practicals = compactPracticalRows(data.practical_reqs);
  const order = data.group === '第八類學群' ? '篩選比序' : '分發比序';
  const prevYear = Number(year) - 1;
  return (
    <article className="guide" aria-label={year+' 學年度招生簡章'}>
      <div className="row lead">
        <h3><b>{year}</b> 學年度招生簡章</h3>
        {data.source_url && <a href={data.source_url} target="_blank" rel="noreferrer">官方分則 ↗</a>}
      </div>
      <dl className="facts">
        <div><dt>招生名額</dt><dd>{getQuota(data)} <small>名</small></dd></div>
        <div><dt>在校排名門檻</dt><dd>{data.school_rank_limit != null ? <>前 {data.school_rank_limit}<small>%</small></> : '未列'}</dd></div>
        <div><dt>學群</dt><dd className="group">{data.group || '未列'}</dd></div>
      </dl>
      {changes.length > 0 && <details className="change">
        <summary>較 {prevYear} 學年{previous.quota !== data.quota ? '名額 '+previous.quota+' → '+data.quota+' 名' : '有異動'}<span>共 {changes.length} 項變動</span></summary>
        <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
      </details>}
      {noHistory && <p className="none">歷年查無同校同名、相同名額類型的資料。</p>}
      <h4>學測與英聽檢定</h4>
      {standards.length ? <dl className="exams">{standards.map(({subject,label})=>
        <div key={subject}><dt>{subject}</dt><dd>{label}</dd></div>)}</dl> : <p>未列檢定門檻</p>}
      {!!(practicals.length || data.practical_notes) && <>
        <h4>術科檢定</h4>
        <dl className="exams">{practicals.map(({item,label})=>
          <div key={item}><dt>{item}</dt><dd>{label}</dd></div>)}</dl>
        {data.practical_notes && <p className="notes">{data.practical_notes}</p>}
      </>}
      <h4>{order}</h4>
      {data.criteria?.length ? <ol>{data.criteria.map(c=>
        <li key={c.order}><span>{String(c.order).padStart(2,'0')}</span>{c.item}</li>)}</ol> : <p>分則未列比序</p>}
      <h4>簡章備註</h4>
      <p className="notes">{data.notes || '分則未列備註'}</p>
      {previous && !changes.length && <p className="same">招生名額、學測與英聽檢定、{order}與 {prevYear} 學年度相同。</p>}
      {!previous && previousLoaded && !noHistory && <p className="same">{prevYear} 學年度查無同名校系及相同名額類型，無法比較。</p>}
    </article>
  );
}
