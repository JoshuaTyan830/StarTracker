import { MAX_COMPARE } from '../lib/constants';
import { Icon } from './Controls';

export default function AppNav({ activePage, onNavigate, compareCount }) {
  return (
    <nav className="masthead" aria-label="主選單">
      <div className="sheet">
        <button className="wordmark" onClick={() => onNavigate('home')} aria-label="StarTracker 首頁">
          <img alt="" width="36" height="36" src={import.meta.env.BASE_URL + 'star.svg'} />
          StarTracker
        </button>
        <button aria-current={activePage === 'home' ? 'page' : undefined} onClick={() => onNavigate('home')}>
          <Icon name="book" />校系資料庫
        </button>
        <button aria-current={activePage === 'compare' ? 'page' : undefined} onClick={() => onNavigate('compare')}>
          <Icon name="columns" />校系比對
          <span className="compare-count" data-filled={compareCount > 0}>{compareCount}<span> / {MAX_COMPARE}</span></span>
        </button>
      </div>
    </nav>
  );
}
