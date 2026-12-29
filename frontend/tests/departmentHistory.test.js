import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareHistory, chartYears, changedOrders, rankSeries } from '../src/lib/departmentHistory.js';

const years = Array.from({ length: 10 }, (_, i) => String(115 - i));
const ntu = years.map(year => {
  const url = new URL('../public/data/stars/' + year + '.json', import.meta.url);
  return JSON.parse(readFileSync(url)).filter(d => d.school_id === '001' && !d.is_extra_quota);
});
const history = name => years.map((year, i) => ({
  year, data: ntu[i].find(d => d.dept_name === name),
})).filter(row => row.data);

test('同一校系兩輪共用時間軸，缺值保留空格', () => {
  const { years: rows } = prepareHistory(history('資訊管理學系'));
  const axis = chartYears(years);
  assert.deepEqual(axis, [106,107,108,109,110,111,112,113,114,115]);
  assert.deepEqual(chartYears(['115','113']), [113,114,115]);
  const [first, second] = rankSeries(rows, axis);
  assert.equal(first.values.at(-2), 1);
  assert.equal(first.values.at(-1), null);
  assert.equal(second.values.at(-1), 8);
  assert.deepEqual(axis.filter((_, i) => second.values[i] != null), [109,112,115]);
  assert.equal(rows[1].followUps[0][0].round1, '55');
  assert.equal(rows[1].pass, null);
});

test('逐輪標記最後比序並提示順位變動', () => {
  const { years: rows, orders } = prepareHistory(history('歷史學系'));
  const y113 = rows.find(y => y.year === '113');
  assert.deepEqual(y113.last, [1, 7]);
  assert.equal(y113.followUps[1].at(-1).round2, '2%');
  assert.deepEqual(changedOrders(rows.slice(0,3), orders), []);
  assert.deepEqual(changedOrders(rows.slice(3,5), orders), [4,5,6,7]);
});

test('牙醫學系跨制度時不把篩選當成錄取，也不跨年連線', () => {
  const { years: rows } = prepareHistory(history('牙醫學系'));
  const series = rankSeries(rows, chartYears(years));
  const screening = series.find(s => s.label === '篩選');
  const first = series.find(s => s.label === '一輪');
  assert.ok(screening && first);
  assert.ok(screening.values.slice(0,3).every(v => v == null));
  assert.ok(first.values.slice(3).every(v => v == null));
  assert.deepEqual(rows.find(y => y.year === '109').rounds, [1]);
  assert.deepEqual(rows.find(y => y.year === '108').rounds, [1,2]);
});

test('歷年檢定以使用者成績判斷，空資料不產生趨勢', () => {
  const userScores = { scores: { 國文:'1', 英文:'1', 數學A:'1', 自然:'1' } };
  const model = prepareHistory(history('資訊管理學系'), { referenceYear:'115', userScores });
  assert.equal(model.years[0].pass, false);
  assert.deepEqual(rankSeries([], chartYears(years)), []);
  assert.deepEqual(prepareHistory([]).orders, []);
});
