import { Switch } from '../Controls';
import TrendLineChart from '../history/TrendLineChart';

export default function CompareChartPanel({ model, stage, onStageChange, highlightKey, onHoverKey, loading }) {
  const { blocks, stages, axis } = model;
  const hasData = blocks.some(block => block.ranks[stage]);
  return (
    <section className="comparison-chart">
      <div className="section-bar">
        <h2>{stages.length === 1 && stage === '篩選' ? '歷年篩選校排' : '歷年校排'}</h2>
        {stages.length > 1 && <Switch options={stages} label="校排階段" value={stage} onChange={onStageChange} />}
      </div>
      {hasData ? <>
        <TrendLineChart blocks={blocks} axis={axis} stage={stage} highlightKey={highlightKey} onHoverKey={onHoverKey} />
        <p>數字越小，校排越前面。{stage === '篩選' && '第八類學群顯示通過篩選的校排。'}「—」表示該年未列此項校排。</p>
      </> : (
        <p className="no-ranks">{loading ? '歷年資料載入中…' : '所選校系未列' + (stage ?? '歷年') + '校排。'}</p>
      )}
    </section>
  );
}
