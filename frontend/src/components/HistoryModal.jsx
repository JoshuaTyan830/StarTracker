import { useEffect, useMemo, useRef, useState } from 'react';
import { loadUserScores } from '../lib/userScoresStore';
import AddToCompareButton from './AddToCompareButton';
import CurrentProspectus from './history/CurrentProspectus';
import DepartmentHistory from './history/DepartmentHistory';
import './history/departmentDetail.css';

export default function HistoryModal({
  selectedAnchor, selectedDept, compareAnchor, referenceYear, historicalData,
  availableYears, yearCache, compare, onClose, gsatStats, userScores: userScoresProp,
}) {
  const dialog = useRef(null);
  const [page, setPage] = useState('guide');
  const [savedScores] = useState(() => userScoresProp ?? loadUserScores());
  const dept = selectedDept ?? selectedAnchor;
  const current = historicalData.find(({ data }) => data.phase === 'prospectus');
  const archive = useMemo(() => historicalData.filter(row => row !== current), [historicalData, current]);
  const loading = availableYears.some(year => !yearCache[year]);
  const showHistory = loading || archive.length > 0 || !current;
  const mobilePage = !current ? 'past' : !showHistory ? 'guide' : page;
  const isScreening = archive.length ? archive.every(({data}) => data.group === '第八類學群') : dept.group === '第八類學群';
  const referenceIsGuide = yearCache[referenceYear]?.[0]?.phase === 'prospectus';

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="dept-dialog" aria-labelledby="dept-detail-title"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'new-view' + (!showHistory ? ' solo' : '')}>
        <header className="title">
          <div><div className="school">{dept.school_name || selectedAnchor.school_name}<span>{dept.dept_id}</span></div>
            <h2 id="dept-detail-title">{dept.dept_name}</h2></div>
          <div className="actions">
            {compare && compareAnchor && <AddToCompareButton anchor={compareAnchor} compare={compare} variant="headerInline" />}
            <button className="close" autoFocus aria-label="關閉系所詳情" onClick={onClose}>×</button>
          </div>
        </header>
        {current && showHistory && <nav className="phone" aria-label="系所資料">
          <button aria-pressed={mobilePage === 'guide'} onClick={() => setPage('guide')}>{current.year} 簡章</button>
          <button aria-pressed={mobilePage === 'past'} onClick={() => setPage('past')}>歷年{isScreening ? '篩選' : '錄取'}與趨勢</button>
        </nav>}
        <div className={'layout' + (!current ? ' history-only' : '')} data-page={mobilePage}>
          {current && <CurrentProspectus year={current.year} data={current.data}
            previous={archive.find(row => Number(row.year) === current.year - 1)?.data}
            previousLoaded={Boolean(yearCache[current.year-1])} noHistory={!showHistory} />}
          {showHistory && <DepartmentHistory archive={archive} loading={loading} screening={isScreening}
            anchorId={dept.dept_id} availableYears={availableYears.filter(y=>Number(y)!==Number(current?.year))}
            referenceYear={referenceYear} referenceRequirements={selectedDept?.requirements}
            gsatStats={gsatStats} userScores={referenceIsGuide ? undefined : userScoresProp ?? savedScores} />}
        </div>
      </div>
    </dialog>
  );
}
