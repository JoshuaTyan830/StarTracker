import { GSAT_INPUT_SUBJECTS, LISTENING_GRADES } from '../lib/gsatConversion';
import { hasAnyUserScore } from '../lib/userScoresStore';

export default function ScoreInputPanel({
  userScores, onChange, qualFilterEnabled, onQualFilterChange,
  passCount, totalCount, qualFilterActive,
}) {
  function setScore(subject, value) {
    const digits = value.replace(/\D/g, '').slice(0, 2);
    onChange({ ...userScores, scores: { ...userScores.scores, [subject]: digits } });
  }

  return (
    <fieldset className="exam-scores">
      <legend>我的學測成績</legend>
      <div>
        {GSAT_INPUT_SUBJECTS.map(subject => (
          <label key={subject}>{subject}
            <input inputMode="numeric" placeholder="—" aria-label={subject + '級分'}
              value={userScores.scores[subject]} onChange={e => setScore(subject, e.target.value)} />
          </label>
        ))}
        <label>英聽
          <select value={userScores.listening} onChange={e => onChange({ ...userScores, listening: e.target.value })}>
            <option value="">—</option>
            {LISTENING_GRADES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      </div>
      <label>
        <input type="checkbox" checked={qualFilterEnabled} disabled={!hasAnyUserScore(userScores)}
          onChange={e => onQualFilterChange(e.target.checked)} />
        僅顯示通過檢定校系
      </label>
      {qualFilterActive && <p>{passCount} / {totalCount} 筆通過檢定</p>}
    </fieldset>
  );
}
