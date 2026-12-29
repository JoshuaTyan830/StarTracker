import { buildEquivalentItem } from './gsatConversion.js';
import { evaluateStage1Requirements } from './requirementCheck.js';
import { compactRequirementRows, compactPracticalRows, compactCriteriaRows, buildSchoolRankTrend } from './historyUtils.js';

export function prepareHistory(archive, { referenceYear, gsatStats, referenceRequirements, userScores } = {}) {
  const points = buildSchoolRankTrend(archive);
  const years = archive.map(({year, data}) => {
    const screening = data.group === '第八類學群';
    const requirements = compactRequirementRows(data.requirements).map(req => {
      const raw = data.requirements.find(row => row.subject === req.subject);
      const level = raw?.min_level ?? raw?.score?.replace?.(/[^\d]/g, '');
      const equivalent = gsatStats && referenceYear && String(year) !== String(referenceYear) && level
        ? buildEquivalentItem(gsatStats, year, referenceYear, req.subject, Number(level), referenceRequirements ?? [])
        : null;
      return { ...req, equivalent: equivalent?.level };
    });
    const pass = evaluateStage1Requirements(data, userScores, {
      year, referenceYear, gsatStats, referenceRequirements: referenceRequirements ?? [],
    });
    const practical = compactPracticalRows(data.practical_reqs);
    const criteria = compactCriteriaRows(data.criteria).sort((a,b) => a.order - b.order);
    const rounds = screening ? [1] : [1,2];
    const used = rounds.map(i => criteria.filter(row => hasResult(row['round'+i])));
    const followUps = used.map(rows => rows.filter(row => !row.item?.includes('在校學業')));
    return {
      year, data, screening, requirements, pass, practical, criteria, rounds, followUps,
      point: points.find(p => p.year === Number(year)),
      byOrder: Object.fromEntries(criteria.map(r => [r.order, r])),
      last: used.map(rows => rows.at(-1)?.order),
      subjects: Object.fromEntries(requirements.map(r=>[r.subject,r])),
      practice: Object.fromEntries(practical.map(r=>[r.item,r.label])),
    };
  });
  return {
    years,
    points,
    orders: [...new Set(years.flatMap(y => y.criteria.map(c => Number(c.order))))].sort((a,b)=>a-b),
    subjects: [...new Set(years.flatMap(y=>Object.keys(y.subjects)))],
    practice: [...new Set(years.flatMap(y=>Object.keys(y.practice)))],
  };
}

export function hasResult(value) {
  return value != null && value !== '' && value !== '--' && value !== '—';
}

export function chartYears(availableYears) {
  const years = availableYears.map(Number).filter(Number.isFinite);
  if (!years.length) return [];
  const start = Math.min(...years);
  return Array.from({length: Math.max(...years) - start + 1}, (_,i)=>start+i);
}

export function changedOrders(rows, orders) {
  return orders.filter(i=>new Set(rows.map(y=>y.byOrder[i]?.item)).size>1);
}


// The same department may switch from placement to screening across years.
// Give each stage its own row and leave gaps for missing results.
export function rankSeries(years, axis) {
  const byYear = new Map(years.map(row => [Number(row.year), row]));
  const stages = [
    { label: '一輪', key: 'round1', screening: false },
    { label: '二輪', key: 'round2', screening: false },
    { label: '篩選', key: 'round1', screening: true },
  ];
  return stages.map(({ label, key, screening }) => ({
    label,
    color: key === 'round1' ? 'r1' : 'r2',
    values: axis.map(year => {
      const row = byYear.get(year);
      return row?.screening === screening ? row.point?.[key] ?? null : null;
    }),
  })).filter(series => series.values.some(value => value != null));
}
