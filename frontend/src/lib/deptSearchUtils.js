// Use exact school names so 臺大 does not also select 臺灣師範大學.
const SCHOOL_ALIASES = {
  國立臺灣大學: ['臺大'], 國立政治大學: ['政大'], 國立清華大學: ['清大'],
  國立成功大學: ['成大'], 國立陽明交通大學: ['陽明交大', '陽交大', '交大'],
  國立交通大學: ['交大'], 國立臺灣師範大學: ['臺師大', '師大'],
  國立中央大學: ['中央'], 國立中興大學: ['中興'], 國立中正大學: ['中正'],
  國立中山大學: ['中山'], 國立臺北大學: ['北大'], 國立臺灣海洋大學: ['海大'],
  國立彰化師範大學: ['彰師大'], 國立高雄師範大學: ['高師大'],
  國立嘉義大學: ['嘉大'], 國立臺南大學: ['南大'], 國立宜蘭大學: ['宜大'],
  國立高雄大學: ['高大'], 國立臺東大學: ['東大'], 國立東華大學: ['東華'],
  國立臺北教育大學: ['國北教', '北教大'], 國立臺中教育大學: ['中教大'],
  臺北醫學大學: ['北醫'], 高雄醫學大學: ['高醫'], 中國醫藥大學: ['中國醫'],
  中山醫學大學: ['中山醫'], 輔仁大學: ['輔大'], 臺北市立大學: ['北市大'],
};

const DEPT_ALIASES = [
  ['資訊管理', '資管'], ['資訊工程', '資工'], ['資訊科學', '資科'],
  ['企業管理', '企管'], ['工商管理', '工管'], ['國際企業', '國企'],
  ['財務金融', '財金'], ['電機工程', '電機'], ['機械工程', '機械'],
  ['化學工程', '化工'], ['材料科學與工程', '材料'], ['土木工程', '土木'],
  ['外國語文', '外文'], ['中國文學', '中文'], ['應用數學', '應數'],
];

/** 搜尋用：台／臺、大小寫統一 */
export function normalizeSearchText(text) {
  return String(text ?? '')
    .replace(/台/g, '臺')
    .toLowerCase()
    .trim();
}

/** 去掉空白與常見間隔符，讓「臺灣大學法律」能對到「臺灣大學 法律學系」 */
export function compactSearchText(text) {
  return normalizeSearchText(text).replace(/[\s·．・\-—／/|｜,，、]/g, '');
}

/** 以空白切詞；無字串時回傳空陣列（代表不篩關鍵字） */
export function searchTokens(term) {
  const normalized = normalizeSearchText(term);
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

function tokenMatchesHaystack(token, haystack, compactHaystack) {
  const compactTok = compactSearchText(token);
  return (
    haystack.includes(token) ||
    (compactTok.length > 0 && compactHaystack.includes(compactTok))
  );
}

/**
 * 多關鍵字 AND 比對。
 * 支援「臺灣大學 法律」與連續輸入「臺灣大學法律」（略過學校／系名間空白）。
 */
export function matchesDepartmentSearch(
  { schoolName = '', deptName = '', deptId = '', extra = [] },
  term
) {
  const tokens = searchTokens(term);
  if (tokens.length === 0) return true;

  const parts = [schoolName, deptName, deptId, ...extra];
  const haystack = normalizeSearchText(parts.join(' '));
  const compactHaystack = compactSearchText(parts.join(''));

  if (tokens.every((tok) => tokenMatchesHaystack(tok, haystack, compactHaystack))) return true;

  const school = compactSearchText(schoolName);
  const schools = [school, school.replace(/^國立/, '').replace(/大學$/, ''), ...(SCHOOL_ALIASES[school] ?? [])];
  const dept = compactSearchText(deptName);
  const departments = [dept];
  for (const [full, alias] of DEPT_ALIASES) {
    if (dept.includes(full)) {
      const shortName = dept.replace(full, alias);
      departments.push(shortName, shortName.replace('學系', '系'));
    }
  }

  return tokens.every((token) => {
    if (tokenMatchesHaystack(token, haystack, compactHaystack)) return true;
    const term = compactSearchText(token);
    return term.length > 0 && schools.some((name) =>
      departments.some((department) => (name + department).includes(term))
    );
  });
}

export function matchesDepartmentEntry(entry, term) {
  const dept = entry.displayDept;
  return matchesDepartmentSearch({
    schoolName: dept.school_name,
    deptName: dept.dept_name,
    deptId: dept.dept_id,
    extra: entry.years.map((year) => entry.byYear[year]?.dept_id ?? ''),
  }, term);
}
