import { MAX_COMPARE } from '../../lib/constants';
import { Icon } from '../Controls';

export default function CompareSidebar({
  blocks, onAddClick, onRemove, canAdd, hoveredKey, onHoverKey, onOpenDept,
}) {
  return (
    <aside className="comparison-list">
      <div className="section-bar">
        <h2>比對清單</h2>
        <span>{blocks.length} / {MAX_COMPARE}</span>
      </div>
      <ul>
        {blocks.map(({ item, color }) => (
          <li key={item.key} style={{ '--series': color }} data-active={hoveredKey === item.key}
            onMouseEnter={() => onHoverKey(item.key)} onMouseLeave={() => onHoverKey(null)}
            onFocus={() => onHoverKey(item.key)} onBlur={() => onHoverKey(null)}>
            <button className="compare-name" title="查看校系詳情" onClick={() => onOpenDept(item)}>
              <span>{item.anchor.school_name} <span className="dept-code">{item.anchor.dept_id}</span></span>
              <b>{item.anchor.dept_name}</b>
            </button>
            <button className="remove" aria-label={'移除 ' + item.label} onClick={() => onRemove(item.key)}>
              <Icon name="close" size={17} />
            </button>
          </li>
        ))}
      </ul>
      {canAdd && <button className="primary add-dept" onClick={onAddClick}><Icon name="plus" />加入校系</button>}
    </aside>
  );
}
