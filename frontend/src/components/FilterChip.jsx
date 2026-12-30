import { Icon } from './Controls';

export default function FilterChip({ label, onRemove }) {
  return (
    <button className="filter-chip" onClick={onRemove} aria-label={'移除 ' + label}>
      {label}<Icon name="close" size={14} />
    </button>
  );
}
