"""Compare workbook coverage, check PDF order, and score predictions against withheld labels."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path

from group_mapping import (
    MAPPING_YEARS, NUMBERED, archived_groups, assign_groups, attach_pdf_positions,
    name_index, name_matches, workbook,
)
from pipeline_config import ALL_YEARS, v1_path


def audit_year(year, baseline_dir):
    rows = json.loads(v1_path(str(year)).read_text(encoding="utf-8"))
    attach_pdf_positions(year, rows)
    if any("pdf_row" not in row for row in rows):
        raise ValueError(f"{year}: PDF order evidence is incomplete")
    counts = Counter(total=len(rows))
    original = {(r["dept_id"], r["dept_name"]): (r["group"], r["group_source"]) for r in rows}
    if baseline_dir:
        baseline = json.loads((baseline_dir / f"{year}.json").read_text(encoding="utf-8"))
        old = {(r["dept_id"], r["dept_name"]): r["group"] for r in baseline}
        if original.keys() != old.keys():
            raise ValueError(f"{year}: baseline population differs")
        for key, (group, source) in original.items():
            counts["old_unknown"] += not old[key]
            counts["new_unknown"] += not group
            if not old[key] and group:
                counts[f"recovered_{source}"] += 1
            if old[key] and not group:
                counts["withdrawn"] += 1
    for row in rows:
        only = name_matches(row, name_index((114,)))
        all_years = name_matches(row, name_index(MAPPING_YEARS))
        counts["name_114"] += len(only) == 1
        counts["name_all"] += len(all_years) == 1
        if not only and len(all_years) == 1:
            counts[f"new_name_{min(next(iter(all_years.values())))}"] += 1
        if len(only) == 1 and len(all_years) > 1:
            counts["reference_conflict"] += 1

    # Hide all current-year workbooks and archived labels, including both quota types.
    references = tuple(y for y in MAPPING_YEARS if y != year)
    statuses = assign_groups(year, rows, references, archives=False)
    counts["inverted_schools_blind"] = sum(v == "reversal" for v in statuses.values())
    truth_runs = defaultdict(dict)
    for row in rows:
        code = row["dept_id"]
        known = (workbook(year)[code][4] if year in MAPPING_YEARS else
                 archived_groups().get((year, row["pdf_school"], code)))
        if known and row["group_source"].startswith("cross_year_"):
            counts["name_checked"] += 1
            counts["name_correct"] += row["group"] == known
        if row["group_source"] == "inferred_table_order":
            counts["order_blind"] += 1
            if known:
                counts["order_checked"] += 1
                counts["order_correct"] += row["group"] == known
        if known and row["pdf_section"] == "main":
            truth_runs[row["school_id"]].setdefault(code, known)
    for groups in truth_runs.values():
        ranks = [NUMBERED.index(g) for g in groups.values() if g in NUMBERED]
        counts["known_unique_codes"] += len(ranks)
        counts["true_reversals"] += sum(a > b for a, b in zip(ranks, ranks[1:]))
    counts["published_order"] = sum(s == "inferred_table_order" for _, s in original.values())
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline-dir", type=Path, help="Pre-change JSON files named 106.json, etc.")
    args = parser.parse_args()
    for year in ALL_YEARS:
        print(year, json.dumps(audit_year(int(year), args.baseline_dir), ensure_ascii=False))


if __name__ == "__main__":
    main()
