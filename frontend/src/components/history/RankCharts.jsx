import { chartYears, rankSeries } from '../../lib/departmentHistory';

export default function RankCharts({ rows, availableYears }) {
  const years = chartYears(availableYears);
  const series = rankSeries(rows, years);
  const values = series.flatMap(row => row.values).filter(v => v != null);
  const bottom = Math.max(...values);
  const top = Math.min(...values);
  const level = value => ((value - top) / (bottom - top || 1)) * 46 + 35;


  return (
    <div className="plots" style={{ '--years': years.length }}>
      <h3>歷年校排</h3>
      {series.map(({ label, color, values: data }) => {
        return (
          <div key={label} className={'plot ' + color}>
            <b>{label}</b>
            <div className="marks">
              {data.map((value, j) => {
                const next = data[j + 1];
                return <div className="slot" key={years[j]}>
                  <span className="sr-only">{years[j]} 學年</span>
                  {value == null ? <span className="blank">–</span> : (
                    <div className="point" style={{ top: level(value) + '%' }}>
                      {next != null && <div className="line" style={{ '--dy': (level(next) - level(value)) + 'cqh' }} />}
                      <span>{value}%</span><i />
                    </div>
                  )}
                </div>;
              })}
            </div>
          </div>
        );
      })}
      <div className="axis" aria-hidden="true">{years.map(year => <span key={year}>{year}</span>)}</div>
    </div>
  );
}
