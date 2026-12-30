import { useState } from 'react';
import { matchesDepartmentSearch } from '../lib/deptSearchUtils';
import { Modal, SearchField } from './Controls';

export default function FilterModal({ onClose, schoolOptions, selectedSchoolIds, onChange, resultCount }) {
  const [query, setQuery] = useState('');
  const schools = schoolOptions.filter(school => matchesDepartmentSearch(
    { schoolName: school.school_name, deptId: school.school_id }, query
  ));

  function selectVisible(checked) {
    const next = new Set(selectedSchoolIds);
    schools.forEach(({ school_id: id }) => checked ? next.add(id) : next.delete(id));
    onChange(next);
  }

  return (
    <Modal title="選擇學校" className="school-picker" onClose={onClose} footer={<>
      <button onClick={() => onChange(new Set())}>清除全部</button>
      <button className="primary" onClick={onClose}>查看 {resultCount.toLocaleString()} 筆結果</button>
    </>}>
      <SearchField value={query} onChange={setQuery} placeholder="搜尋校名、簡稱或學校代碼" autoFocus />
      <div className="section-bar">
        <span aria-live="polite">{selectedSchoolIds.size ? '已選 ' + selectedSchoolIds.size + ' 所' : '不限學校'}</span>
        <button disabled={!schools.length} onClick={() => selectVisible(true)}>{query ? '全選搜尋結果' : '全選'}</button>
        {query && <button onClick={() => selectVisible(false)}>取消勾選搜尋結果</button>}
      </div>
      <div className="school-options">
        {!schools.length && <p>找不到符合的學校</p>}
        {schools.map(({ school_id: id, school_name: name }) => (
          <label key={id}>
            <input type="checkbox" checked={selectedSchoolIds.has(id)} onChange={e => {
              const next = new Set(selectedSchoolIds);
              if (e.target.checked) next.add(id);
              else next.delete(id);
              onChange(next);
            }} />
            <span className="dept-code">{id}</span>{name}
          </label>
        ))}
      </div>
    </Modal>
  );
}
