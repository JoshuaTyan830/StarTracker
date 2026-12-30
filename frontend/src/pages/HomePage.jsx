import { useState, useMemo, useEffect, useCallback } from 'react';
import { Icon, Modal, PageHeading, SearchField, Switch } from '../components/Controls';
import ActiveFilterBar from '../components/ActiveFilterBar';
import DeptTable from '../components/DeptTable';
import FilterModal from '../components/FilterModal';
import HistoryModal from '../components/HistoryModal';
import ScoreInputPanel from '../components/ScoreInputPanel';
import {
  PRESENCE_FILTER_ALL,
  QUOTA_FILTER_ALL,
  QUOTA_FILTER_EXTRA,
  QUOTA_FILTER_REGULAR,
} from '../lib/constants';
import {
  buildDepartmentIndex,
  buildGroupOptions,
  getGroupLabel,
  buildSchoolNameRegistry,
  buildSchoolOptionsFromIndex,
  deptIndexKey,
  findDeptInYear,
  getDisplayDeptForYear,
  getHistoricalData,
} from '../lib/deptUtils';
import { fetchYearData } from '../lib/starDataApi';
import { matchesDepartmentEntry } from '../lib/deptSearchUtils';
import { parseSchoolRank, meetsSchoolRankLimit } from '../lib/schoolRank';
import { passesStage1Requirements } from '../lib/requirementCheck';
import { hasAnyUserScore, loadUserScores, saveUserScores } from '../lib/userScoresStore';
import { useGsatStats } from '../hooks/useGsatStats';
import {
  loadHomeBrowseState,
  saveHomeBrowseState,
} from '../lib/homeBrowseStore';

export default function HomePage({ starData, compare }) {
  const {
    availableYears,
    referenceYear,
    setReferenceYear,
    yearCache,
    setYearCache,
    loadError,
    manifestStats,
    manifestSchoolNames,
    yearCacheRef,
    inflightRef,
  } = starData;

  const [requestedYear, setPresenceYear] = useState(() => {
    const saved = loadHomeBrowseState();
    return saved?.presenceYear ?? PRESENCE_FILTER_ALL;
  });
  const [searchTerm, setSearchTerm] = useState(
    () => loadHomeBrowseState()?.searchTerm ?? ''
  );
  const [schoolRank, setSchoolRank] = useState(() => loadHomeBrowseState()?.schoolRank ?? '');
  const [requestedGroups, setSelectedGroupIds] = useState(
    () => new Set(loadHomeBrowseState()?.selectedGroupIds ?? [])
  );
  const [requestedSchools, setSelectedSchoolIds] = useState(
    () => new Set(loadHomeBrowseState()?.selectedSchoolIds ?? [])
  );
  const [quotaFilter, setQuotaFilter] = useState(() => {
    const saved = loadHomeBrowseState()?.quotaFilter;
    return saved === QUOTA_FILTER_REGULAR ||
      saved === QUOTA_FILTER_EXTRA
      ? saved
      : QUOTA_FILTER_ALL;
  });
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedAnchor, setSelectedAnchor] = useState(null);
  const [userScores, setUserScores] = useState(() => loadUserScores());
  const [qualFilterEnabled, setQualFilterEnabled] = useState(
    () => loadUserScores().qualFilterEnabled
  );

  const { stats: gsatStats } = useGsatStats();

  useEffect(() => {
    saveUserScores({ ...userScores, qualFilterEnabled });
  }, [userScores, qualFilterEnabled]);

  useEffect(() => {
    if (!selectedAnchor) return undefined;

    const ordered = [...availableYears].sort((a, b) => {
      if (a === referenceYear) return -1;
      if (b === referenceYear) return 1;
      return Number(b) - Number(a);
    });

    let cancelled = false;

    (async () => {
      for (const year of ordered) {
        if (cancelled) return;
        if (yearCacheRef.current[year] || inflightRef.current.has(year)) continue;

        inflightRef.current.add(year);
        try {
          const data = await fetchYearData(year);
          if (cancelled) return;
          setYearCache((prev) => ({ ...prev, [year]: data }));
        } catch {
          // ignore
        } finally {
          inflightRef.current.delete(year);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAnchor, availableYears, referenceYear, setYearCache, yearCacheRef, inflightRef]);

  const schoolNameRegistry = useMemo(
    () =>
      buildSchoolNameRegistry(
        yearCache,
        availableYears,
        referenceYear,
        manifestSchoolNames
      ),
    [yearCache, availableYears, referenceYear, manifestSchoolNames]
  );

  const departmentIndex = useMemo(
    () =>
      buildDepartmentIndex(
        yearCache,
        availableYears,
        referenceYear,
        schoolNameRegistry
      ),
    [yearCache, availableYears, referenceYear, schoolNameRegistry]
  );

  const isLoadingInitial = !yearCache[referenceYear] && !loadError;
  const loadedYearCount = availableYears.filter((y) => yearCache[y]).length;
  const isBackgroundLoading = loadedYearCount < availableYears.length;

  const prospectusOnly = yearCache[referenceYear]?.[0]?.phase === 'prospectus' || manifestStats?.[referenceYear]?.phase === 'prospectus';
  const listedDepartments = useMemo(
    () => prospectusOnly ? departmentIndex.filter(entry => entry.byYear[referenceYear]) : departmentIndex,
    [departmentIndex, prospectusOnly, referenceYear]
  );

  const groupOptions = useMemo(
    () => buildGroupOptions(listedDepartments.map((e) => e.displayDept)),
    [listedDepartments]
  );

  const schoolOptions = useMemo(
    () => buildSchoolOptionsFromIndex(listedDepartments, schoolNameRegistry),
    [listedDepartments, schoolNameRegistry]
  );

  // Do not discard saved filters while older school years are still loading.
  const selectedGroupIds = useMemo(() => {
    if (isBackgroundLoading) return requestedGroups;
    return new Set(groupOptions.filter(group => requestedGroups.has(group)));
  }, [groupOptions, requestedGroups, isBackgroundLoading]);

  const selectedSchoolIds = useMemo(() => {
    if (isBackgroundLoading) return requestedSchools;
    const ids = schoolOptions.map(school => school.school_id);
    return new Set(ids.filter(id => requestedSchools.has(id)));
  }, [schoolOptions, requestedSchools, isBackgroundLoading]);

  const presenceYear = availableYears.includes(requestedYear) ? requestedYear : PRESENCE_FILTER_ALL;

  useEffect(() => {
    saveHomeBrowseState({
      searchTerm,
      schoolRank,
      presenceYear,
      selectedGroupIds,
      selectedSchoolIds,
      quotaFilter,
    });
  }, [searchTerm, schoolRank, presenceYear, selectedGroupIds, selectedSchoolIds, quotaFilter]);

  const unknownGroupPct = manifestStats?.[referenceYear]?.unknown_group_pct ?? 0;

  const rank = prospectusOnly ? parseSchoolRank(schoolRank) : null;
  const invalidRank = prospectusOnly && schoolRank !== '' && rank === null;
  const qualFilterActive =
    !prospectusOnly && qualFilterEnabled && hasAnyUserScore(userScores);

  const selectedFilterItemCount =
    selectedGroupIds.size +
    selectedSchoolIds.size +
    (presenceYear !== PRESENCE_FILTER_ALL ? 1 : 0) +
    (qualFilterActive ? 1 : 0) +
    (rank !== null ? 1 : 0) +
    (quotaFilter !== QUOTA_FILTER_ALL ? 1 : 0);

  const getDeptForReferenceYear = useCallback(
    (entry) => entry.byYear[referenceYear],
    [referenceYear]
  );

  const browseFilteredIndex = useMemo(() => {
    const term = searchTerm.trim();
    return listedDepartments.filter((entry) => {
      if (rank !== null && !meetsSchoolRankLimit(entry.byYear[referenceYear], rank)) return false;
      if (presenceYear !== PRESENCE_FILTER_ALL && !entry.byYear[presenceYear]) {
        return false;
      }
      if (selectedSchoolIds.size > 0 && !selectedSchoolIds.has(entry.school_id)) {
        return false;
      }
      if (quotaFilter === QUOTA_FILTER_REGULAR && entry.is_extra_quota) {
        return false;
      }
      if (quotaFilter === QUOTA_FILTER_EXTRA && !entry.is_extra_quota) {
        return false;
      }
      const dept = entry.displayDept;
      const matchSearch = matchesDepartmentEntry(entry, term);
      const group = dept.group || '未知學群';
      const matchGroup =
        selectedGroupIds.size === 0 || selectedGroupIds.has(group);
      return matchSearch && matchGroup;
    });
  }, [
    listedDepartments,
    rank,
    referenceYear,
    searchTerm,
    selectedGroupIds,
    presenceYear,
    selectedSchoolIds,
    quotaFilter,
  ]);

  const qualPassCount = useMemo(() => {
    if (!qualFilterActive) return 0;
    return browseFilteredIndex.filter((entry) => {
      const dept = getDeptForReferenceYear(entry);
      return dept && passesStage1Requirements(dept, userScores);
    }).length;
  }, [
    browseFilteredIndex,
    qualFilterActive,
    userScores,
    getDeptForReferenceYear,
  ]);

  const filteredIndex = useMemo(() => {
    if (!qualFilterActive) {
      return browseFilteredIndex;
    }
    return browseFilteredIndex.filter((entry) => {
      const dept = getDeptForReferenceYear(entry);
      return dept && passesStage1Requirements(dept, userScores);
    });
  }, [
    browseFilteredIndex,
    qualFilterActive,
    userScores,
    getDeptForReferenceYear,
  ]);

  const resultCount = filteredIndex.length;

  const historicalData = useMemo(
    () => getHistoricalData(yearCache, availableYears, selectedAnchor),
    [yearCache, availableYears, selectedAnchor]
  );

  const selectedIndexEntry = useMemo(() => {
    if (!selectedAnchor) return null;
    return departmentIndex.find(
      (entry) => entry.key === deptIndexKey(selectedAnchor)
    );
  }, [departmentIndex, selectedAnchor]);

  const selectedDept = selectedAnchor
    ? (findDeptInYear(yearCache[referenceYear], selectedAnchor) ??
      getDisplayDeptForYear(selectedIndexEntry, referenceYear) ??
      selectedAnchor)
    : null;

  const yearRangeLabel =
    availableYears.length > 1
      ? `${availableYears[availableYears.length - 1]}–${availableYears[0]}`
      : (availableYears[0] ?? '');

  const compareKeys = useMemo(
    () => new Set(compare.items.map((i) => i.key)),
    [compare.items]
  );

  const compareAnchor = selectedDept
    ? {
        ...selectedAnchor,
        school_name: selectedDept.school_name ?? selectedAnchor.school_name,
        dept_name: selectedDept.dept_name ?? selectedAnchor.dept_name,
        dept_id: selectedDept.dept_id ?? selectedAnchor.dept_id,
      }
    : selectedAnchor;

  const [schoolPicker, setSchoolPicker] = useState(false);
  const resultYear = prospectusOnly
    ? availableYears.find(year => Number(year) < Number(referenceYear) &&
        manifestStats?.[year]?.phase !== 'prospectus' && yearCache[year]?.[0]?.phase !== 'prospectus')
    : referenceYear;

  function clearFilters() {
    setSelectedGroupIds(new Set());
    setSelectedSchoolIds(new Set());
    setPresenceYear(PRESENCE_FILTER_ALL);
    setQualFilterEnabled(false);
    setSchoolRank('');
    setQuotaFilter(QUOTA_FILTER_ALL);
  }

  function toggleFilter(setSelection, item) {
    setSelection(previous => {
      const next = new Set(previous);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  const controls = (
    <div className="filters">
      <label className="filter-line">對照學年
        <select value={referenceYear} onChange={e => setReferenceYear(e.target.value)}>
          {availableYears.map(year => <option key={year} value={year}>{year} 學年度</option>)}
        </select>
      </label>
      {prospectusOnly ? (
        <div>
          <label className="filter-line">我的校排
            <span className="rank-entry">前
              <input inputMode="numeric" aria-label="我的全校排名前百分之幾" aria-describedby="rank-help"
                placeholder="例 10" value={schoolRank} aria-invalid={invalidRank}
                onChange={e => setSchoolRank(e.target.value)} />
              %
            </span>
          </label>
          <p id="rank-help" role="status" className={invalidRank ? 'invalid' : ''}>
            {invalidRank ? '請輸入 1 至 100 的整數，尚未套用校排篩選。'
              : rank ? '已依簡章校排門檻篩選。' : '依簡章的校排門檻篩選。'}
            學測檢定待 {referenceYear} 學年度五標公布後開放。
          </p>
        </div>
      ) : <ScoreInputPanel userScores={userScores} onChange={setUserScores} qualFilterEnabled={qualFilterEnabled}
        onQualFilterChange={setQualFilterEnabled} passCount={qualPassCount}
        totalCount={browseFilteredIndex.length} qualFilterActive={qualFilterActive} />}
      <fieldset>
        <legend>名額類型</legend>
        <Switch label="名額類型" value={quotaFilter} onChange={setQuotaFilter} options={[
          { id: QUOTA_FILTER_ALL, label: '全部' },
          { id: QUOTA_FILTER_REGULAR, label: '一般生' },
          { id: QUOTA_FILTER_EXTRA, label: '外加名額' },
        ]} />
      </fieldset>
      <div className="groups-filter">
        <div className="section-bar">
          <h3>學群</h3>
          <button onClick={() => setSelectedGroupIds(new Set(groupOptions))}>全選</button>
          <button onClick={() => setSelectedGroupIds(new Set())}>清除</button>
        </div>
        <div className="group-ticks">
          {groupOptions.map(group => (
            <label key={group}>
              <input type="checkbox" checked={selectedGroupIds.has(group)}
                onChange={() => toggleFilter(setSelectedGroupIds, group)} />
              {getGroupLabel(group)}
            </label>
          ))}
        </div>
      </div>
      <label className="filter-line">招生學年
        <select value={presenceYear} onChange={e => setPresenceYear(e.target.value)}>
          <option value={PRESENCE_FILTER_ALL}>不限學年</option>
          {availableYears.map(year => <option key={year} value={year}>{year} 學年度</option>)}
        </select>
      </label>
      <p>{prospectusOnly ? '只列出 ' + referenceYear + ' 學年度簡章中的校系。' : '若對照學年未招生，列出最近有資料的學年。'}
        {presenceYear !== PRESENCE_FILTER_ALL && '另限 ' + presenceYear + ' 學年度也有招生的校系。'}</p>
    </div>
  );

  return (
    <main>
      <PageHeading title="繁星校系資料庫">
        <strong>{referenceYear}</strong> 學年度{prospectusOnly ? '簡章' : '招生資料'}
        <span className="sep" />{yearRangeLabel} 歷年查詢
      </PageHeading>
      <div className="sheet browse-layout">
        <aside className="filter-rail">
          <div className="section-bar">
            <h2><Icon name="filter" />篩選條件</h2>
            <button onClick={clearFilters} disabled={!selectedFilterItemCount && !invalidRank}>
              <Icon name="clear" size={14} />重設
            </button>
          </div>
          {controls}
        </aside>
        <section className="results" aria-label="校系列表">
          <div className="query-tools">
            <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="搜尋校系簡稱、全名或代碼（如台大資管）" />
            <button className="secondary" onClick={() => setSchoolPicker(true)}>
              <Icon name="school" />選擇學校{selectedSchoolIds.size > 0 && ' (' + selectedSchoolIds.size + ')'}
              <Icon name="down" size={15} />
            </button>
            <button className="primary mobile-filter" onClick={() => setShowFilterModal(true)}>
              <Icon name="filter" />篩選條件{selectedFilterItemCount > 0 && ' (' + selectedFilterItemCount + ')'}
            </button>
          </div>
          <ActiveFilterBar presenceYear={presenceYear} selectedGroupIds={selectedGroupIds}
            selectedSchoolIds={selectedSchoolIds} schoolOptions={schoolOptions}
            qualFilterActive={qualFilterActive} referenceYear={referenceYear}
            rank={rank} onClearRank={() => setSchoolRank('')}
            onClearQualFilter={() => setQualFilterEnabled(false)}
            quotaFilter={quotaFilter} onClearQuotaFilter={() => setQuotaFilter(QUOTA_FILTER_ALL)}
            onClearYear={() => setPresenceYear(PRESENCE_FILTER_ALL)}
            onRemoveGroup={group => toggleFilter(setSelectedGroupIds, group)}
            onRemoveSchool={id => toggleFilter(setSelectedSchoolIds, id)} onClearAll={clearFilters} />
          {loadError && !yearCache[referenceYear] && <p className="warning" role="alert">
            無法載入 {referenceYear} 學年度資料，請重新整理。{loadError}
          </p>}
          {unknownGroupPct > 0 && <p className="warning">
            {referenceYear} 學年度有 {unknownGroupPct}% 校系缺少學群資料，可在「未知學群」中查詢。
          </p>}
          <DeptTable filteredIndex={filteredIndex} availableYears={availableYears} referenceYear={referenceYear}
            resultYear={resultYear} isLoadingInitial={isLoadingInitial} loadedYearCount={loadedYearCount}
            isBackgroundLoading={isBackgroundLoading} onSelectEntry={setSelectedAnchor}
            onToggleCompare={compare.toggle} compareKeys={compareKeys}
            onReset={() => { clearFilters(); setSearchTerm(''); }} />
        </section>
      </div>

      {showFilterModal && (
        <Modal title="篩選條件" className="filter-picker" onClose={() => setShowFilterModal(false)} footer={<>
          <button onClick={clearFilters}>清除全部</button>
          <button className="primary" onClick={() => setShowFilterModal(false)}>查看 {resultCount.toLocaleString()} 筆結果</button>
        </>}>{controls}</Modal>
      )}
      {schoolPicker && <FilterModal schoolOptions={schoolOptions} selectedSchoolIds={selectedSchoolIds}
        onChange={setSelectedSchoolIds} onClose={() => setSchoolPicker(false)} resultCount={resultCount} />}

      {selectedAnchor && (
        <HistoryModal
          selectedAnchor={selectedAnchor}
          selectedDept={selectedDept}
          compareAnchor={compareAnchor}
          referenceYear={referenceYear}
          historicalData={historicalData}
          availableYears={availableYears}
          yearCache={yearCache}
          compare={compare}
          onClose={() => setSelectedAnchor(null)}
          gsatStats={gsatStats}
          userScores={userScores}
        />
      )}
    </main>
  );
}
