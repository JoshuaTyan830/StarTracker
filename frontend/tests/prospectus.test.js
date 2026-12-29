import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deptIndexKey } from '../src/lib/deptUtils.js';
import { getProspectusChanges } from '../src/lib/prospectusChanges.js';
import { matchesDepartmentSearch } from '../src/lib/deptSearchUtils.js';
import { meetsSchoolRankLimit, parseSchoolRank } from '../src/lib/schoolRank.js';

const year = (y) => JSON.parse(readFileSync(new URL(`../public/data/stars/${y}.json`, import.meta.url)));
const current = year(116);
const previous = new Map(year(115).map((dept) => [deptIndexKey(dept), dept]));
const ntu = (name) => current.find((dept) =>
  dept.school_id === '001' && dept.dept_name === name && !dept.is_extra_quota
);
const changesFor = (dept) => getProspectusChanges(previous.get(deptIndexKey(dept)), dept);

test('只比較簡章條件，區分文字格式和一般／外加名額', () => {
  assert.deepEqual(changesFor(ntu('資訊管理學系')), []);
  const changes = changesFor(ntu('材料科學與工程學系'));
  assert.ok(changes.includes('招生名額 4 → 2 名（減少 2 名）'));
  assert.ok(changes.includes('國文檢定 前標 → 不檢定'));
  assert.ok(changes.every((change) => !change.includes('比序')));
  const math = current.filter((dept) => dept.dept_id === '00520');
  assert.deepEqual(math.map((dept) => changesFor(dept).filter((s) => s.startsWith('招生名額'))), [
    ['招生名額 23 → 22 名（減少 1 名）'], [],
  ]);
});

test('比序互換時顯示各順位的差異', () => {
  const dept = ntu('資訊管理學系');
  const criteria = dept.criteria.map((item) => {
    if (item.order === 3) return { ...item, order: 4 };
    if (item.order === 4) return { ...item, order: 3 };
    return item;
  });
  assert.deepEqual(changesFor({ ...dept, criteria }), ['第 3 比序 學測數A → 學測英文', '第 4 比序 學測英文 → 學測數A']);
});

test('校排門檻含邊界，缺值不視為通過', () => {
  for (const input of ['', '0', '-1', '101', '1.5', '1e1', 'abc']) assert.equal(parseSchoolRank(input), null);
  for (const limit of [20, 30, 40, 50]) {
    const dept = { school_rank_limit: limit };
    assert.ok(meetsSchoolRankLimit(dept, parseSchoolRank(String(limit))));
    assert.ok(!meetsSchoolRankLimit(dept, limit + 1));
  }
  assert.ok(!meetsSchoolRankLimit({}, 1));
  assert.equal(current.filter((dept) => meetsSchoolRankLimit(dept, 23)).length, 2309);
});

test('校系簡稱可連寫、分詞，也可搭配代碼搜尋', () => {
  const search = (query) => current.filter((r) => matchesDepartmentSearch({
    schoolName: r.school_name, deptName: r.dept_name, deptId: r.dept_id,
  }, query));
  for (const query of ['台大資管', '臺大 資管', '台大資管系', '國立臺灣大學資訊管理學系', '資管 00139', '00139']) {
    assert.deepEqual(search(query).map((d) => d.dept_name), ['資訊管理學系']);
  }
  for (const [query, school] of [['成大資工', '國立成功大學'], ['政大企管', '國立政治大學'], ['台師大', '國立臺灣師範大學']]) {
    assert.deepEqual([...new Set(search(query).map((r) => r.school_name))], [school]);
  }
});
