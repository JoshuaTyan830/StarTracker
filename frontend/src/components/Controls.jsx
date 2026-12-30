import { useEffect, useRef } from 'react';

const icons = {
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
  columns: 'M3 4h7v16H3zM14 4h7v16h-7zM6 8h1m10 0h1',
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
  school: 'M2 8 12 3l10 5H2Zm3 3v6m5-6v6m4-6v6m5-6v6M3 20h18',
  filter: 'M3 7h5m4 0h9M3 17h9m4 0h5M8 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0m4 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  plus: 'M5 12h14M12 5v14',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm4 12 5 5L20 6',
  down: 'm6 9 6 6 6-6',
  collapse: 'm7 9 5-5 5 5m-10 6 5 5 5-5',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  clear: 'M4 10a8 8 0 1 1 1.5 7M4 4v6h6',
};

export function Icon({ name, size = 18 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={icons[name]} />
    </svg>
  );
}

export function PageHeading({ title, children }) {
  return (
    <header className="page-heading">
      <div className="sheet">
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </header>
  );
}

export function SearchField({ value, onChange, placeholder, autoFocus = false }) {
  const input = useRef(null);
  return (
    <div className="query-field">
      <Icon name="search" size={21} />
      <input type="text" ref={input} autoFocus={autoFocus} aria-label={placeholder}
        value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      {value && <button aria-label="清除搜尋" onClick={() => { onChange(''); input.current.focus(); }}>
        <Icon name="close" />
      </button>}
    </div>
  );
}

export function Switch({ label, options, value, onChange }) {
  return (
    <div className="mode-switch" role="group" aria-label={label}>
      {options.map(({ id, label: text }) => (
        <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog className={'picker ' + className} ref={ref} aria-label={title}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      onCancel={e => { e.preventDefault(); onClose(); }}>
      <div className="picker-inner">
        <header>
          <h2>{title}</h2>
          <button aria-label="關閉" onClick={onClose}><Icon name="close" size={22} /></button>
        </header>
        {children}
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}
