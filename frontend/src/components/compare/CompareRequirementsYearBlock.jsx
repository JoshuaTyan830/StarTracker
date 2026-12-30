import { buildYearRequirementsRows, getRequirementColorLevel } from '../../lib/compareRequirementsUtils';

export default function CompareRequirementsYearBlock({ year, blocks }) {
  const { gsatRows, practicalRows } = buildYearRequirementsRows(year, blocks);
  const rows = [...gsatRows, ...practicalRows];
  if (!rows.length) return (
    <tr><th scope="row">檢定</th>{blocks.map(({ item, byYear }) =>
      <td key={item.key}>{byYear[year] ? '未列檢定' : '—'}</td>)}</tr>
  );

  return rows.map(({ key, subject, cells }) => (
    <tr key={key || subject}>
      <th scope="row">{subject}</th>
      {blocks.map(({ item }) => {
        const label = cells[item.key];
        return (
          <td key={item.key}>
            <span className="standard" data-level={getRequirementColorLevel(label, subject)}>{label || '—'}</span>
          </td>
        );
      })}
    </tr>
  ));
}
