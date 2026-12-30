import { chartYears, prepareHistory, rankSeries } from './departmentHistory.js';
import { compareColor } from './compareColors.js';

export const STAGES = [
  { id: '一輪', label: '第一輪' },
  { id: '二輪', label: '第二輪' },
  { id: '篩選', label: '篩選' },
];

// Share the department view's rules for year gaps and changes in admission stage.
export function buildComparison(items, departmentIndex, years, guideYears) {
  const axis = chartYears(years.filter(year => !guideYears.includes(year)));
  const blocks = items.map((item, index) => {
    const byYear = departmentIndex.find(entry => entry.key === item.key)?.byYear ?? {};
    const archive = years.filter(year => byYear[year] && !guideYears.includes(year))
      .map(year => ({ year, data: byYear[year] }));
    const history = prepareHistory(archive).years;
    const series = rankSeries(history, axis);
    return {
      item, color: compareColor(index), byYear,
      ranks: Object.fromEntries(series.map(({ label, values }) => [label, values])),
      hasScreening: history.some(row => row.screening),
      hasPlacement: history.some(row => !row.screening),
    };
  });
  const stages = STAGES.filter(stage => blocks.some(block =>
    stage.id === '篩選' ? block.hasScreening : block.hasPlacement
  ));
  return { blocks, stages, axis };
}
