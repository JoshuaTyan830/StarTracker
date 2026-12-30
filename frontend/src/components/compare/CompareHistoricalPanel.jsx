import { useState } from 'react';
import { formatQuotaAdmittedLine } from '../../lib/compareRequirementsUtils';
import { Switch } from '../Controls';
import CriteriaYearBlock from './CompareDeptCell';
import CompareDeptColumnHeader from './CompareDeptColumnHeader';
import CompareRequirementsYearBlock from './CompareRequirementsYearBlock';

const MODES = [
  { id: 'requirements', label: '檢定標準' },
  { id: 'criteria', label: '比序項目' },
];

export default function CompareHistoricalPanel({ blocks, years, guideYears, onOpenDept }) {
  const [mode, setMode] = useState('requirements');
  const criteria = mode === 'criteria';
  const shown = years.filter(year => blocks.some(({ byYear }) => byYear[year]));
  return (
    <section className="history-compare">
      <div className="section-bar">
        <h2>歷年招生條件</h2>
        <Switch label="比較內容" options={MODES} value={mode} onChange={setMode} />
      </div>
      {criteria && <p>括號為各輪錄取人數，底色標示該輪最後一項比序。第八類學群另列篩選結果。</p>}
      <div className="history-scroll" tabIndex={0} role="region" aria-label="各校系歷年條件對照">
        <table style={{ '--count': blocks.length }} data-mode={mode}>
          <thead>
            <tr>
              <th scope="col">學年／項目</th>
              {blocks.map(({ item, color }) => (
                <CompareDeptColumnHeader key={item.key} item={item} accentColor={color} onOpenDept={onOpenDept} />
              ))}
            </tr>
          </thead>
          {shown.map(year => {
            const guide = guideYears.includes(year);
            return (
              <tbody key={year} data-guide={guide}>
                <tr className="year-summary">
                  <th scope="rowgroup"><strong>{year}</strong>{guide && ' 簡章'}</th>
                  {blocks.map(({ item, byYear }) => (
                    <td key={item.key}>{formatQuotaAdmittedLine(byYear[year]) ?? '無資料'}</td>
                  ))}
                </tr>
                {guide && <tr>
                  <th scope="row">校排門檻</th>
                  {blocks.map(({ item, byYear }) => {
                    const limit = byYear[year]?.school_rank_limit;
                    return <td key={item.key}>{limit != null ? <b>前 {limit}%</b> : '—'}</td>;
                  })}
                </tr>}
                {criteria ? (
                  <CriteriaYearBlock year={year} blocks={blocks} />
                ) : <CompareRequirementsYearBlock year={year} blocks={blocks} />}
              </tbody>
            );
          })}
        </table>
      </div>
    </section>
  );
}
