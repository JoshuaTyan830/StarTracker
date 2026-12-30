import { useMemo, useState } from 'react';
import { matchesDepartmentEntry } from '../../lib/deptSearchUtils';
import { Icon, Modal, SearchField } from '../Controls';

export default function ComparePickerModal({
  onClose, departmentIndex, compareKeys, onSelect, referenceYear, inline = false,
}) {
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const results = departmentIndex.filter(entry =>
      !compareKeys.has(entry.key) && matchesDepartmentEntry(entry, query.trim()));
    // Retain discontinued departments for lookups, but place this year's results first.
    return results.sort((a, b) => Number(!!b.byYear[referenceYear]) - Number(!!a.byYear[referenceYear]));
  }, [departmentIndex, query, compareKeys, referenceYear]);

  const content = <>
    <SearchField value={query} onChange={setQuery} placeholder="搜尋校系簡稱、全名或代碼（如台大資管）" autoFocus={!inline} />
    <div className="picker-caption" role="status">
      {list.length > 80 ? '列出前 80 筆，可輸入校名或系名縮小範圍' : '找到 ' + list.length + ' 筆校系'}
    </div>
    <ul className="picker-list">
      {list.slice(0, 80).map(entry => {
        const dept = entry.displayDept;
        return (
          <li key={entry.key}>
            <button onClick={() => { onSelect(entry.anchor); onClose(); }}>
              <span className="dept-code">{dept.dept_id}</span>
              <span>{dept.school_name}
                {!entry.byYear[referenceYear] && <small>最近招生 {entry.years[0]} 學年</small>}
              </span>
              <strong>{dept.dept_name}</strong>
              <Icon name="plus" />
            </button>
          </li>
        );
      })}
      {!list.length && <li className="no-results">{departmentIndex.length ? '試試其他系名、校名或代碼' : '校系資料載入中…'}</li>}
    </ul>
  </>;

  if (inline) return (
    <section className="compare-start">
      <div>
        <h2>搜尋並加入校系</h2>
        <p>選好校系後，可以並排查看校排趨勢、檢定標準與比序項目。</p>
      </div>
      <div>{content}</div>
    </section>
  );
  return <Modal className="compare-picker" title="加入校系" onClose={onClose}>{content}</Modal>;
}
