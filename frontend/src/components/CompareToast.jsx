import { Icon } from './Controls';

export default function CompareToast({ toast, onDismiss }) {
  if (!toast) return null;
  return (
    <div role="status" className="compare-toast" data-tone={toast.type}>
      {toast.type === 'success' && <Icon name="check" />}
      {toast.message}
      <button aria-label="關閉通知" onClick={onDismiss}><Icon name="close" /></button>
    </div>
  );
}
