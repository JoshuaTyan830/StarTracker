import { criteriaRowsForCompareDisplay } from '../../lib/historyUtils';
import { hasResult } from '../../lib/departmentHistory';

function RoundValue({ value, last, className }) {
  return hasResult(value)
    ? <b className={className} data-last={last}>{value}</b>
    : <span className="muted">—</span>;
}

function CompareDeptCell({ column, index }) {
  const { rows, screening, guide, data, last1, last2 } = column;
  if (!data) return <td className="muted">—</td>;
  const row = rows[index];
  return (
    <td>
      <div className="compare-criteria" data-guide={guide} data-screening={screening}>
        {row ? <>
          <span>{row.item}</span>
          {!guide && <RoundValue value={row.round1} last={last1 === row.order} className="rank-first" />}
          {!guide && !screening && <RoundValue value={row.round2} last={last2 === row.order} className="rank-second" />}
        </> : <>
          <strong>{guide ? (screening ? '篩選順序' : '分發順序') : '項目'}</strong>
          {!guide && (screening ? <span>篩選</span> : <>
            <span className="rank-first">一輪{column.count1 != null && ' (' + column.count1 + ')'}</span>
            <span className="rank-second">二輪{column.count2 != null && ' (' + column.count2 + ')'}</span>
          </>)}
        </>}
      </div>
    </td>
  );
}

// One table row per priority keeps the columns aligned when a description wraps.
export default function CriteriaYearBlock({ year, blocks }) {
  const columns = blocks.map(({ item, byYear }) => {
    const data = byYear[year];
    const rows = criteriaRowsForCompareDisplay(data?.criteria);
    return {
      key: item.key, rows, data,
      screening: data?.group === '第八類學群',
      guide: data?.phase === 'prospectus',
      count1: data?.admitted_round1 ?? data?.round1_admitted,
      count2: data?.admitted_round2 ?? data?.round2_admitted,
      last1: rows.findLast(r => hasResult(r.round1))?.order,
      last2: rows.findLast(r => hasResult(r.round2))?.order,
    };
  });
  return <>
    <tr className="criteria-row criteria-label">
      <th scope="row">比序</th>
      {columns.map(column => <CompareDeptCell key={column.key} column={column} />)}
    </tr>
    {columns[0].rows.map(({ order }, index) => (
      <tr className="criteria-row" key={order}>
        <th scope="row">{order}</th>
        {columns.map(column => <CompareDeptCell key={column.key} column={column} index={index} />)}
      </tr>
    ))}
  </>;
}
