import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDepartmentIndex, deptIndexKey } from '../src/lib/deptUtils.js';
import { buildComparison } from '../src/lib/compareHistory.js';
import { formatQuotaAdmittedLine } from '../src/lib/compareRequirementsUtils.js';

const years = ['116', '115', '114', '109', '108'];
const data = Object.fromEntries(years.map(year => [
  year, JSON.parse(readFileSync(new URL('../public/data/stars/' + year + '.json', import.meta.url)))
    .filter(row => row.school_id === '001'),
]));
const entries = buildDepartmentIndex(data, years, '116');
const choose = id => data['116'].filter(row => row.dept_id === id)
  .map(anchor => ({ key: deptIndexKey(anchor), anchor }));

test('比對頁共用非簡章學年軸，同一校系的一般、外加名額分列', () => {
  const items = choose('00105');
  const { blocks, axis, stages } = buildComparison(items, entries, years, ['116']);
  assert.equal(blocks.length, 2);
  assert.deepEqual(axis, [108, 109, 110, 111, 112, 113, 114, 115]);
  assert.deepEqual(stages.map(s => s.id), ['一輪', '二輪']);
  for (const block of blocks) {
    assert.equal(block.byYear['116'].is_extra_quota, block.item.anchor.is_extra_quota);
    assert.equal(block.ranks['一輪'][2], null);
    assert.match(formatQuotaAdmittedLine(block.byYear['116']), /結果待公布/);
  }
  assert.notEqual(blocks[0].ranks['一輪'].at(-1), blocks[1].ranks['一輪'].at(-1));
});

test('同時比對臺大資管與牙醫，分發和第八類篩選分開', () => {
  const { blocks: [im, dental], stages } = buildComparison(
    [...choose('00139'), ...choose('00162')], entries, years, ['116']
  );
  assert.deepEqual(stages.map(s => s.id), ['一輪', '二輪', '篩選']);
  assert.equal(im.ranks['一輪'].at(-1), null);
  assert.equal(im.ranks['二輪'].at(-1), 8);
  assert.equal(im.ranks['篩選'], undefined);
  assert.equal(dental.ranks['一輪'].at(-1), null);
  assert.equal(dental.ranks['篩選'][0], null);
  assert.equal(dental.ranks['篩選'].at(-1), 1);
  assert.match(formatQuotaAdmittedLine(dental.byYear['115']), /通過篩選/);
  assert.match(formatQuotaAdmittedLine(dental.byYear['108']), /錄取/);
});

test('只有簡章或尚未載入時不顯示虛構的歷年結果', () => {
  for (const index of [entries, []]) {
    const model = buildComparison(choose('00139'), index, ['116'], ['116']);
    assert.deepEqual(model.axis, []);
    assert.deepEqual(model.stages, []);
    assert.deepEqual(model.blocks[0].ranks, {});
  }
});
