import { memo, useMemo, useState } from 'react';
import { formatYearsCoverage, getQuota, groupEvidenceLabel } from '../lib/deptUtils';
import { findSchoolRankCriteria, groupIndexBySchool, parsePercentileValue } from '../lib/historyUtils';
import { Icon } from './Controls';
import './directory.css';

function ResultRanks({ data }) {
  const row = findSchoolRankCriteria(data?.criteria);
  const first = parsePercentileValue(row?.round1 ?? row?.round1_result);
  const second = parsePercentileValue(row?.round2 ?? row?.round2_result);
  const screening = data?.group === '第八類學群';
  return (
    <span className="placement">
      {screening && <small>篩選</small>}
      <span className={first == null ? 'muted' : 'rank-first'}>{first == null ? '—' : first + '%'}</span>
      {!screening && <span className={second == null ? 'muted' : 'rank-second'}>{second == null ? '—' : second + '%'}</span>}
    </span>
  );
}

const DepartmentRow = memo(function DepartmentRow({
  entry, availableYears, resultYear, referenceYear, selected, onSelectEntry, onToggleCompare,
}) {
  const dept = entry.displayDept;
  const evidence = groupEvidenceLabel(dept.group_source);
  const extra = entry.is_extra_quota;
  const action = selected ? '移出比對' : '加入比對';
  const name = extra ? dept.dept_name.replace('【外加】', '') : dept.dept_name;
  return (
    <tr className="dept-line" data-selected={selected} onClick={() => onSelectEntry(entry.anchor)}>
      <td className="dept-code">{dept.dept_id}</td>
      <td className="dept-label">
        <button>{name}{extra && <span className="extra-label">外加</span>}</button>
        {!entry.byYear[referenceYear] && <small>採 {entry.years[0]} 學年資料</small>}
      </td>
      <td className="dept-group">{dept.group || '未知學群'}{evidence && <small>{evidence}</small>}</td>
      <td className="seats">{getQuota(dept)}</td>
      <td className="choices">{dept.max_choices ?? '—'}</td>
      {resultYear && <td className="rank-result"><ResultRanks data={entry.byYear[resultYear]} /></td>}
      <td className="year-coverage">{formatYearsCoverage(entry.years, availableYears)}</td>
      <td className="line-action">
        <button aria-pressed={selected} aria-label={action + ' ' + dept.school_name + ' ' + dept.dept_name}
          title={action} onClick={e => { e.stopPropagation(); onToggleCompare(entry.anchor); }}>
          <Icon name={selected ? 'check' : 'plus'} />
        </button>
      </td>
    </tr>
  );
});

export default function DeptTable({
  filteredIndex, availableYears, referenceYear, resultYear, isLoadingInitial, loadedYearCount,
  isBackgroundLoading, onSelectEntry, onToggleCompare, compareKeys, onReset,
}) {
  const schoolGroups = useMemo(() => groupIndexBySchool(filteredIndex), [filteredIndex]);
  // A previous collapse must not hide matches after searching or changing filters.
  const [collapsed, setCollapsed] = useState(null);
  const closed = collapsed?.index === filteredIndex ? collapsed.ids : new Set();
  const setClosed = ids => setCollapsed({ index: filteredIndex, ids });
  const allClosed = schoolGroups.every(group => closed.has(group.school_id));
  function toggle(id) {
    const next = new Set(closed);
    if (closed.has(id)) next.delete(id);
    else next.add(id);
    setClosed(next);
  }

  return (
    <>
      <div className="section-bar result-meta">
        <p role="status">{isLoadingInitial ? '校系資料載入中…' : <>
          <b>{schoolGroups.length}</b> 所大學<span className="sep" />
          <b>{filteredIndex.length.toLocaleString()}</b> 筆校系
        </>}</p>
        {isBackgroundLoading && <small>載入中 {loadedYearCount}/{availableYears.length}</small>}
        {!!schoolGroups.length && <button onClick={() => setClosed(allClosed ? new Set() : new Set(schoolGroups.map(g => g.school_id)))}>
          <Icon name="collapse" size={16} />{allClosed ? '展開全部' : '收合全部'}
        </button>}
      </div>
      {resultYear && !allClosed && <p className="rank-key">
        {resultYear} 校排<span className="rank-first">一輪</span><span className="rank-second">二輪</span>，第八類另標篩選
      </p>}
      <table className="directory" data-folded={allClosed} aria-label="校系招生資料">
        {!allClosed && <thead><tr>
          <th className="dept-code">代碼</th>
          <th className="dept-label">系所名稱</th>
          <th className="dept-group">學群</th>
          <th className="seats">名額</th>
          <th className="choices">可填志願</th>
          {resultYear && <th className="rank-result">
            {resultYear} 校排
            <span className="placement"><span className="rank-first">一輪</span><span className="rank-second">二輪</span></span>
          </th>}
          <th className="year-coverage">歷年資料</th>
          <th className="line-action">比對</th>
        </tr></thead>}
        {schoolGroups.map(({ school_id: id, school_name: name, entries }) => (
          <tbody key={id}>
            <tr className="school-line">
              <th scope="rowgroup" colSpan={resultYear ? 8 : 7}>
                <button onClick={() => toggle(id)} aria-expanded={!closed.has(id)}>
                  <span className="dept-code">{id}</span>
                  <strong>{name}</strong>
                  <span>{entries.length} 筆</span>
                  <Icon name="down" />
                </button>
              </th>
            </tr>
            {!closed.has(id) && entries.map(entry =>
              <DepartmentRow key={entry.key} entry={entry} resultYear={resultYear}
                availableYears={availableYears} referenceYear={referenceYear}
                onSelectEntry={onSelectEntry} onToggleCompare={onToggleCompare} selected={compareKeys.has(entry.key)} />
            )}
          </tbody>
        ))}
      </table>
      {!isLoadingInitial && !filteredIndex.length && <div className="no-results">
        <h2>找不到符合條件的校系</h2>
        <button onClick={onReset}>清除搜尋與篩選條件</button>
      </div>}
    </>
  );
}
