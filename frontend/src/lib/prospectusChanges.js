// Result sheets abbreviate the same rules that prospectuses spell out.
const GSAT_NAMES = { 國文: '國', 英文: '英', 數學A: '數A', 數學B: '數B', 自然: '自', 社會: '社' };

function criterionLabel(item) {
  const sum = item.match(/^學測(.+)之級分總和$/);
  if (sum) {
    const subjects = sum[1].split('、');
    if (subjects.every((subject) => GSAT_NAMES[subject])) {
      return '學測' + subjects.map((subject) => GSAT_NAMES[subject]).join('');
    }
  }
  return item
    .replace(/^學測(.+)級分$/, '學測$1')
    .replace(/^學測數學([AB])$/, '學測數$1')
    .replace(/學業成績(?:總平均)?全校排名百分比$/, '學業')
    .replace(/^公民與社會學業$/, '公社學業')
    .replace(/^地球科學學業$/, '地科學業')
    .replace(/^術科考試(.+)分數$/, '術科$1')
    .replace(/^術科考試體育\(百分等級\)$/, '術科體育');
}

export function getProspectusChanges(previous, current) {
  const changes = [];
  if (current.quota !== previous.quota) {
    const delta = current.quota - previous.quota;
    changes.push(`招生名額 ${previous.quota} → ${current.quota} 名（${delta > 0 ? '增加' : '減少'} ${Math.abs(delta)} 名）`);
  }

  const describe = (standard) => standard === '--' ? '不檢定' : standard;
  const standards = (dept) => new Map(dept.requirements.map((req) => [req.subject, req.standard]));
  const before = standards(previous);
  const after = standards(current);
  for (const subject of new Set([...before.keys(), ...after.keys()])) {
    const oldStandard = before.get(subject) ?? '--';
    const newStandard = after.get(subject) ?? '--';
    if (oldStandard !== newStandard) {
      changes.push(`${subject}檢定 ${describe(oldStandard)} → ${describe(newStandard)}`);
    }
  }

  const criteria = (dept) => new Map(dept.criteria.map(({ order, item }) => [Number(order), criterionLabel(item)]));
  const oldCriteria = criteria(previous);
  const newCriteria = criteria(current);
  const orders = [...new Set([...oldCriteria.keys(), ...newCriteria.keys()])].sort((a, b) => a - b);
  for (const order of orders) {
    const oldItem = oldCriteria.get(order) ?? '無';
    const newItem = newCriteria.get(order) ?? '無';
    if (oldItem !== newItem) changes.push(`第 ${order} 比序 ${oldItem} → ${newItem}`);
  }
  return changes;
}
