const COMPARE_COLORS = ['#195b76', '#a14a31', '#237765', '#7a568d', '#99660e'];

export function compareColor(index) {
  return COMPARE_COLORS[index % COMPARE_COLORS.length];
}
