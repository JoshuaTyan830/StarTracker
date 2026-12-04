"""Match historical groups and interpolate only inside verified result-table runs."""
from collections import defaultdict
from functools import lru_cache
import json
import re
import unicodedata

from import_prospectus import read_mapping
from pipeline_config import ROOT, data_dir

MAPPING_YEARS = (114, 115, 116)
NUMBERED = [f"第{n}類學群" for n in "一二三四五六七八"]
MAIN = NUMBERED[:7]


def clean_name(name):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", name or "").replace("【外加】", ""))


@lru_cache(maxsize=None)
def workbook(year):
    return read_mapping(year)


@lru_cache(maxsize=None)
def name_index(years):
    matches = defaultdict(dict)
    for year in years:
        for code, (school, name, _, _, group, *_) in workbook(year).items():
            key = (code[:3], clean_name(school), clean_name(name))
            matches[key].setdefault(group, set()).add(year)
    return matches


def name_matches(row, index):
    school = row.get("pdf_school") or row.get("school_name")
    return index.get((row["school_id"], clean_name(school), clean_name(row["dept_name"])), {})


def attach_pdf_positions(year, rows):
    """Backfill old v1 files once. Verify the full physical row sequence before using it."""
    import pypdfium2 as pdfium

    schools = defaultdict(list)
    for row in rows:
        schools[row["school_id"]].append(row)
    for sid, records in schools.items():
        if all("pdf_row" in row for row in records):
            continue
        positions = []
        for path in sorted(data_dir(str(year)).glob(f"{year}Standard_{sid}*.pdf")):
            section = "eight" if path.stem.endswith("_g8") else "main"
            doc = pdfium.PdfDocument(path)
            try:
                for page in doc:
                    text = page.get_textpage().get_text_bounded()
                    title, school_line = text.splitlines()[:2]
                    label = "第八類學群" if section == "eight" else "第一類學群至第七類學群"
                    school = re.search(rf"校名[：:]\s*[(（]{sid}[)）]\s*(.+?)(?:\s+[＊*]|$)", school_line)
                    if not title.startswith(f"{year}學年度") or label not in title or not school:
                        raise ValueError(f"Unexpected result-table heading in {path}: {title} / {school_line}")
                    for code in re.findall(rf"(?m)^\s*({sid}\d{{2}})(?=\s|$)", text):
                        positions.append((code, section, school[1].strip()))
                    page.close()
            finally:
                doc.close()
        if not positions:
            continue  # Without a source PDF, name matching still works; order inference is disabled.
        if [r["dept_id"] for r in records] != [code for code, _, _ in positions]:
            raise ValueError(f"{year}/{sid}: PDF row sequence differs from v1; reparse this year before enrichment")
        for i, (row, (_, section, school)) in enumerate(zip(records, positions)):
            row.update(pdf_section=section, pdf_row=i, pdf_school=school)


@lru_cache(maxsize=1)
def archived_groups():
    path = ROOT / "data/mappings/historical_group_sources.json"
    records = {}
    for school in json.loads(path.read_text(encoding="utf-8")):
        for group, codes in school["groups"].items():
            for code in codes:
                key = school["year"], school["school"], code
                if key in records or group not in NUMBERED + ["不分學群"]:
                    raise ValueError(f"Invalid archived group: {key}, {group}")
                records[key] = group
    return records


def contemporary_group(year, row, archives):
    if row.get("pdf_section") == "eight":
        return NUMBERED[7], "result_pdf_g8"
    if archives:
        school = row.get("pdf_school") or row.get("school_name")
        group = archived_groups().get((year, school, row["dept_id"]))
        if group:
            return group, "historical_prospectus"
    # CAC's 109 change moved dentistry from group 3 to group 8.
    if 106 <= year <= 108 and clean_name(row["dept_name"]) == "牙醫學系":
        return NUMBERED[2], "historical_rule"
    return None, None


def apply_order(rows, blocked_codes, single_year_codes):
    """Check monotonicity before interpolation. Duplicate codes count as one anchor."""
    blocks = []
    for row in rows:
        if blocks and blocks[-1][0]["dept_id"] == row["dept_id"]:
            blocks[-1].append(row)
        else:
            blocks.append([row])
    anchors = []
    for i, block in enumerate(blocks):
        labels = {r["group"] for r in block if r["group"]}
        if len(labels) > 1 or labels - set(MAIN):
            return "nonordinal"
        if labels:
            anchors.append((i, MAIN.index(labels.pop())))
    if len(anchors) < 2:
        return "insufficient"
    if any(a[1] > b[1] for a, b in zip(anchors, anchors[1:])):
        # Every anchor that participates in an inversion is suspect, even across a plateau.
        suspect = set()
        maximum = -1
        for i, rank in anchors:
            if rank < maximum:
                suspect.add(i)
            maximum = max(maximum, rank)
        minimum = len(MAIN)
        for i, rank in reversed(anchors):
            if rank > minimum:
                suspect.add(i)
            minimum = min(minimum, rank)
        for i in suspect:
            for row in blocks[i]:
                blocked_codes.add(row["dept_id"])
                if row["group_source"].startswith("cross_year_"):
                    row.update(group=None, group_source="unknown")
        return "reversal"
    for (left, g), (right, h) in zip(anchors, anchors[1:]):
        endpoints = (blocks[left][0]["dept_id"], blocks[right][0]["dept_id"])
        if g != h or any(code in single_year_codes for code in endpoints):
            continue
        gap = blocks[left + 1:right]
        if any(block[0]["dept_id"] in blocked_codes for block in gap):
            continue
        for block in gap:
            for row in block:
                row.update(group=MAIN[g], group_source="inferred_table_order")
    return "ordered"


def retain_compatible_hints(table, hints, blocked):
    # Historical hints are displayed separately and never participate in interpolation.
    upper = len(MAIN) - 1
    ceilings = {}
    for row in reversed(table):
        if row["group"] in MAIN:
            upper = MAIN.index(row["group"])
        ceilings[row["dept_id"]] = upper
    lower = 0
    for row in table:
        if row["group"] in MAIN and not row["group_source"].startswith("legacy_"):
            lower = MAIN.index(row["group"])
        if row["group"] or row["dept_id"] in blocked:
            continue
        hint, source = hints.get((row["dept_id"], row["dept_name"]), (None, None))
        if hint in MAIN and lower <= MAIN.index(hint) <= ceilings[row["dept_id"]]:
            row.update(group=hint, group_source=source)


def assign_groups(year, rows, references=MAPPING_YEARS, hints=None, archives=True):
    year = int(year)
    index = name_index(references)
    tables = defaultdict(list)
    blocked = set()
    single_year_codes = set()
    for row in rows:
        code = row["dept_id"]
        if year in references:
            record = workbook(year).get(code)
            # The results may append an instrument specialization to the workbook name.
            name = re.sub(r"《[^》]+》$", "", clean_name(row["dept_name"]))
            if not record or name != clean_name(record[1]):
                raise ValueError(f"{year}/{code}: workbook name differs from {row['dept_name']}")
            group, source = record[4], f"mapping_{year}"
        else:
            group, source = contemporary_group(year, row, archives)
            if not group:
                matches = name_matches(row, index)
                if len(matches) == 1:
                    group, matched_years = next(iter(matches.items()))
                    source = f"cross_year_{min(matched_years)}"
                    if len(matched_years) == 1:
                        single_year_codes.add(code)
                    if group == NUMBERED[7] and row.get("pdf_section") == "main":
                        group, source = None, None
                        blocked.add(code)
                elif matches:
                    blocked.add(code)
        row.update(group=group, group_source=source or "unknown")
        if row.get("pdf_section") == "main":
            tables[row["school_id"]].append(row)
    statuses = {}
    for sid, table in tables.items():
        table.sort(key=lambda row: row["pdf_row"])
        if any(a["dept_id"] > b["dept_id"] for a, b in zip(table, table[1:])):
            statuses[sid] = "code_reversal"
            continue
        statuses[sid] = apply_order(table, blocked, single_year_codes)
        if hints and statuses[sid] in ("ordered", "insufficient", "reversal"):
            retain_compatible_hints(table, hints, blocked)
    return statuses
