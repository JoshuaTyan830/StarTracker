import { useMemo } from 'react';
import {
  PRESENCE_FILTER_ALL,
  QUOTA_FILTER_ALL,
} from '../lib/constants';
import { GROUP_ORDER } from '../lib/deptUtils';
import FilterChip from './FilterChip';

export default function ActiveFilterBar({
  presenceYear,
  selectedGroupIds,
  selectedSchoolIds,
  schoolOptions,
  qualFilterActive,
  rank,
  onClearRank,
  referenceYear,
  quotaFilter,
  onClearQualFilter,
  onClearQuotaFilter,
  onClearYear,
  onRemoveGroup,
  onRemoveSchool,
  onClearAll,
}) {
  const schoolById = useMemo(
    () => new Map(schoolOptions.map((s) => [s.school_id, s])),
    [schoolOptions]
  );

  const groupChips = GROUP_ORDER.filter((g) => selectedGroupIds.has(g));
  const schoolChips = [...selectedSchoolIds].sort((a, b) =>
    String(a).localeCompare(String(b), undefined, { numeric: true })
  );

  const hasFilters =
    presenceYear !== PRESENCE_FILTER_ALL ||
    groupChips.length > 0 ||
    schoolChips.length > 0 ||
    qualFilterActive ||
    rank != null ||
    quotaFilter !== QUOTA_FILTER_ALL;

  if (!hasFilters) return null;

  return (
    <div className="active-filters">
      <div className="flex-1 min-w-0 overflow-x-auto">
        <div className="flex items-center gap-2 w-max pr-1">
          {presenceYear !== PRESENCE_FILTER_ALL && (
            <FilterChip
              label={presenceYear + " 有招生"}
              onRemove={onClearYear}
            />
          )}
          {groupChips.map((group) => (
            <FilterChip
              key={group}
              label={group}
              onRemove={() => onRemoveGroup(group)}
            />
          ))}
          {schoolChips.map((schoolId) => (
            <FilterChip
              key={schoolId}
              label={schoolById.get(schoolId)?.school_name ?? schoolId}
              onRemove={() => onRemoveSchool(schoolId)}
            />
          ))}
          {rank != null && (
            <FilterChip label={`校排前 ${rank}%`} onRemove={onClearRank} />
          )}
          {qualFilterActive && (
            <FilterChip
              label={`${referenceYear} 檢定篩選`}
              onRemove={onClearQualFilter}
            />
          )}
          {quotaFilter !== QUOTA_FILTER_ALL && (
            <FilterChip
              label={quotaFilter}
              onRemove={onClearQuotaFilter}
            />
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onClearAll}
        className="text-xs shrink-0"
      >
        清除
      </button>
    </div>
  );
}
