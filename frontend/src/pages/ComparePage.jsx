import { useEffect, useMemo, useState } from 'react';
import HistoryModal from '../components/HistoryModal';
import {
  buildDepartmentIndex,
  buildSchoolNameRegistry,
  deptIndexKey,
  findDeptInYear,
  getDisplayDeptForYear,
  getHistoricalData,
} from '../lib/deptUtils';
import { buildComparison } from '../lib/compareHistory';
import { PageHeading } from '../components/Controls';
import { MAX_COMPARE } from '../lib/constants';
import '../components/compare/comparison.css';
import { fetchYearData } from '../lib/starDataApi';
import { useGsatStats } from '../hooks/useGsatStats';
import CompareSidebar from '../components/compare/CompareSidebar';
import CompareChartPanel from '../components/compare/CompareChartPanel';
import ComparePickerModal from '../components/compare/ComparePickerModal';
import CompareHistoricalPanel from '../components/compare/CompareHistoricalPanel';

export default function ComparePage({ starData, compare }) {
  const [showPicker, setShowPicker] = useState(false);
  const [stage, setStage] = useState('一輪');
  const [hoveredKey, setHoveredKey] = useState(null);
  const [detailAnchor, setDetailAnchor] = useState(null);

  const {
    availableYears,
    referenceYear,
    yearCache,
    setYearCache,
    manifestSchoolNames,
    manifestStats,
    ensureYearsForAnchors,
    yearCacheRef,
    inflightRef,
  } = starData;

  const { items, remove, add, canAdd, clear } = compare;
  const { stats: gsatStats } = useGsatStats();

  useEffect(() => {
    const anchors = items.map((i) => i.anchor);
    return ensureYearsForAnchors(anchors);
  }, [items, ensureYearsForAnchors]);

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

  const departmentIndex = useMemo(() => {
    try {
      return buildDepartmentIndex(
        yearCache,
        availableYears,
        referenceYear,
        schoolNameRegistry
      );
    } catch {
      return [];
    }
  }, [yearCache, availableYears, referenceYear, schoolNameRegistry]);

  const compareKeys = useMemo(
    () => new Set(items.map((i) => i.key)),
    [items]
  );

  const years = useMemo(() => availableYears.filter(year => yearCache[year])
    .sort((a, b) => Number(b) - Number(a)), [availableYears, yearCache]);
  const guideYears = useMemo(() => years.filter(year =>
    manifestStats?.[year]?.phase === 'prospectus' || yearCache[year]?.[0]?.phase === 'prospectus'
  ), [manifestStats, years, yearCache]);
  const model = useMemo(() => buildComparison(items, departmentIndex, years, guideYears),
    [items, departmentIndex, years, guideYears]);
  const activeStage = model.stages.some(option => option.id === stage) ? stage : model.stages[0]?.id;

  useEffect(() => {
    if (!detailAnchor) return undefined;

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
  }, [
    detailAnchor,
    availableYears,
    referenceYear,
    setYearCache,
    yearCacheRef,
    inflightRef,
  ]);

  const detailIndexEntry = useMemo(() => {
    if (!detailAnchor) return null;
    return departmentIndex.find(
      (entry) => entry.key === deptIndexKey(detailAnchor)
    );
  }, [departmentIndex, detailAnchor]);

  const detailDept = detailAnchor
    ? (findDeptInYear(yearCache[referenceYear], detailAnchor) ??
      getDisplayDeptForYear(detailIndexEntry, referenceYear) ??
      detailAnchor)
    : null;

  const detailHistoricalData = useMemo(
    () => getHistoricalData(yearCache, availableYears, detailAnchor),
    [yearCache, availableYears, detailAnchor]
  );

  const detailCompareAnchor = detailDept
    ? {
        ...detailAnchor,
        school_name: detailDept.school_name ?? detailAnchor.school_name,
        dept_name: detailDept.dept_name ?? detailAnchor.dept_name,
        dept_id: detailDept.dept_id ?? detailAnchor.dept_id,
      }
    : detailAnchor;

  const openDept = ({ anchor }) => setDetailAnchor(anchor);

  return (
    <main>
      <PageHeading title="校系比對">
        <strong>{availableYears.at(-1)}–{availableYears[0]}</strong> 學年度<span className="sep" />最多同時比對 {MAX_COMPARE} 個校系
      </PageHeading>
      <div className="sheet">
        {items.length > 0 && <>
          <div className="compare-layout">
            <CompareSidebar blocks={model.blocks} onAddClick={() => setShowPicker(true)}
              onRemove={remove} canAdd={canAdd} hoveredKey={hoveredKey}
              onHoverKey={setHoveredKey} onOpenDept={openDept} />
            <CompareChartPanel model={model} stage={activeStage} onStageChange={setStage}
              highlightKey={hoveredKey} onHoverKey={setHoveredKey} loading={years.length < availableYears.length} />
          </div>
          <CompareHistoricalPanel blocks={model.blocks} years={years} guideYears={guideYears} onOpenDept={openDept} />
          <footer className="compare-footer">
            <button onClick={() => { if (window.confirm('清空比對清單？')) clear(); }}>清空比對清單</button>
          </footer>
        </>}
        {!items.length && starData.loadError && <p className="warning">{starData.loadError}</p>}
        {(!items.length || showPicker) && <ComparePickerModal
          inline={!items.length} onClose={() => setShowPicker(false)} referenceYear={referenceYear}
          departmentIndex={departmentIndex} compareKeys={compareKeys} onSelect={add} />}
      </div>

      {detailAnchor && (
        <HistoryModal
          selectedAnchor={detailAnchor}
          selectedDept={detailDept}
          compareAnchor={detailCompareAnchor}
          referenceYear={referenceYear}
          historicalData={detailHistoricalData}
          availableYears={availableYears}
          yearCache={yearCache}
          compare={compare}
          onClose={() => setDetailAnchor(null)}
          gsatStats={gsatStats}
        />
      )}
    </main>
  );
}
