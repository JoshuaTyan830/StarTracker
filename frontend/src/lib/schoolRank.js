export function parseSchoolRank(value) {
  if (!/^\d{1,3}$/.test(value)) return null;
  const rank = Number(value);
  return rank >= 1 && rank <= 100 ? rank : null;
}

export function meetsSchoolRankLimit(dept, rank) {
  const limit = parseSchoolRank(dept?.school_rank_limit);
  return limit !== null && rank !== null && rank <= limit;
}
