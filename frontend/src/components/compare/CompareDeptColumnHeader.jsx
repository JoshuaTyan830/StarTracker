export default function CompareDeptColumnHeader({ item, accentColor, onOpenDept }) {
  return (
    <th scope="col" style={{ '--series': accentColor }}>
      <button className="compare-name" onClick={() => onOpenDept(item)} title="查看校系詳情">
        <span>{item.anchor.school_name} <span className="dept-code">{item.anchor.dept_id}</span></span>
        <b>{item.anchor.dept_name}</b>
      </button>
    </th>
  );
}
