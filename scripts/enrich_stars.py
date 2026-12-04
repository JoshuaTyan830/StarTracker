"""Enrich result rows from official workbooks, with separate evidence for historical groups."""
import argparse
from collections import Counter, defaultdict
from functools import lru_cache
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile

from group_mapping import MAPPING_YEARS, assign_groups, attach_pdf_positions, workbook
from pipeline_config import ALL_YEARS, PUBLIC_DATA, v1_path


def loose_name(name):
    return re.sub(r"《[^》]+》|[（(][^）)]*[）)]", "", name).strip()


@lru_cache(maxsize=1)
def legacy_index():
    """114 reference for old choice counts and clearly marked low-confidence suggestions."""
    names, schools = {}, {}
    candidates = defaultdict(list)
    for code, record in workbook(114).items():
        school, name = record[:2]
        name = name.strip()
        schools[code[:3]] = school
        names[school, name] = record
        candidates[school].append((name, loose_name(name), record))
    return names, candidates, schools


@lru_cache(maxsize=None)
def legacy_metadata(school, name, code):
    names, candidates, _ = legacy_index()
    if (school, name) in names:
        return names[school, name], "legacy_name_hint"
    # Only a unique group at the longest matching prefix is usable, even as a hint.
    base = loose_name(name)
    best, length, groups = None, 0, set()
    for full, loose, record in candidates.get(school, ()):
        for prefix in (full, loose):
            size = len(prefix)
            if size < max(4, length) or not (name.startswith(prefix) or base.startswith(prefix)):
                continue
            if size > length:
                best, length, groups = record, size, set()
            groups.add(record[4])
    if best:
        return best, "legacy_name_hint" if len(groups) == 1 else None
    record = workbook(114).get(code)
    return record, "legacy_code_hint" if record and record[0] == school else None


def choice_count(record, extra):
    if not record:
        return None
    choices = record[6] if extra and isinstance(record[6], (int, float)) else record[5]
    return int(choices) if isinstance(choices, (int, float)) else None


@lru_cache(maxsize=1)
def historical_choice_fallback():
    """Reproduce the old choice-count lookup independently of any enriched group labels."""
    _, _, schools = legacy_index()
    by_name, by_code = {}, {}
    for year in ("115", "114"):
        path = v1_path(year)
        if not path.exists():
            path = PUBLIC_DATA / "stars" / f"{year}.json"
        if not path.exists():
            continue
        for row in json.loads(path.read_text(encoding="utf-8")):
            code = row["dept_id"]
            name = row["dept_name"].replace("【外加】", "").strip()
            school = schools.get(code[:3])
            extra = "【外加】" in row["dept_name"]
            record, _ = legacy_metadata(school, name, code)
            record = record or workbook(int(year)).get(code)
            if record:
                count = choice_count(record, extra)
                by_name[school, name, extra] = count
                by_code[code, extra] = count
    return by_name, by_code


def enrich_year(year):
    path = v1_path(year)
    raw = json.loads(path.read_text(encoding="utf-8"))
    unique = {}
    for row in raw:
        if row.get("dept_id"):
            unique.setdefault((row["dept_id"], row["dept_name"]), row)
    rows = list(unique.values())
    attach_pdf_positions(year, rows)
    _, _, schools = legacy_index()
    hints = {}
    for row in rows:
        code, name = row["dept_id"], row["dept_name"]
        row["is_extra_quota"] = "【外加】" in name
        school = row.get("pdf_school") or row.get("school_name") or schools.get(code[:3])
        row["school_name"] = school
        extra = row["is_extra_quota"]
        if int(year) in MAPPING_YEARS:
            record = workbook(int(year))[code]
            choices = record[6 if extra else 5]
            row["max_choices"] = int(choices) if isinstance(choices, (int, float)) else None
            continue
        base = name.replace("【外加】", "").strip()
        record, source = legacy_metadata(school, base, code)
        if source:
            hints[code, name] = (record[4], source)
        # Historical choice counts are independent of group inference and retain
        # the school's previous identifier through mergers / renamings.
        legacy_school = schools.get(code[:3])
        choice_record, _ = legacy_metadata(legacy_school, base, code)
        if choice_record:
            row["max_choices"] = choice_count(choice_record, extra)
        else:
            by_name, by_code = historical_choice_fallback()
            row["max_choices"] = by_name.get((legacy_school, base, extra), by_code.get((code, extra)))

    assign_groups(year, rows, hints=hints)
    counts = Counter(row["group_source"] for row in rows)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as tmp:
        try:
            tmp.write(json.dumps(rows, ensure_ascii=False, indent=2))
            tmp.close()
            Path(tmp.name).replace(path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    print(f"{year}: {len(rows)} rows, {dict(counts)}")
    return {"year": year, "total": len(rows), "sources": dict(counts)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--year", choices=ALL_YEARS)
    group.add_argument("--all", action="store_true")
    args = parser.parse_args()
    for year in ALL_YEARS if args.all else [args.year]:
        enrich_year(year)


if __name__ == "__main__":
    main()
