"""Audit a mapping against CAC group lists, or import pre-results department rules.

python scripts/import_prospectus.py 115 --audit-only
python scripts/import_prospectus.py 116 --cache /path/to/raw-snapshot
Use a fresh cache directory to check a new official revision.
"""
import argparse
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup
from openpyxl import load_workbook

from pipeline_config import ROOT, SCHEMA_VERSION, v2_path

HEADERS = ["校系名稱及代碼", "招生名額", "外加名額", "學群類別",
           "招生名額各學群可選填志願數", "外加名額各學群可選填志願數"]


def page(url, path, form=None, referer=None):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        args = ["curl", "-fsSL", "--retry", "2", "--max-time", "40"]
        if form:
            args += ["-d", form, "-e", referer]
        raw = subprocess.check_output([*args, url])
        if "查詢系統錯誤訊息" in raw.decode("utf-8-sig"):
            raise ValueError(f"查詢失敗 {url}")
        path.write_bytes(raw)
    return BeautifulSoup(path.read_bytes(), "html.parser", from_encoding="utf-8")


def integer_or_label(value):
    return int(value) if str(value).isdigit() else value


def read_mapping(year):
    sheet = load_workbook(ROOT / f"data/mappings/mapping_{year}.xlsx", read_only=True).active
    rows = iter(sheet.values)
    if [v for v in next(rows) if v is not None] != HEADERS:
        raise ValueError("Unexpected mapping header")
    result = {}
    for row in rows:
        if all(v is None for v in row):
            continue
        name, *values = row[:6]
        match = re.fullmatch(r"([^\n]+)\n(.+?)\s*\((\d{5})\)", name)
        if not match or any(v is not None for v in row[6:]):
            raise ValueError(f"Unexpected mapping row {row}")
        school, dept, code = match.groups()
        if code in result:
            raise ValueError(f"Duplicate mapping code {code}")
        result[code] = [school, dept.strip(), *values]
    return result


def official_list(year, cache):
    index = f"https://www.cac.edu.tw/star{year}/query.php"
    entry = page(index, cache / "index.htm")
    records = {}
    for group in range(9):
        link = entry.select_one(f'a[href$="/SGroup{group}.htm"]')
        url = urljoin(index, link["href"])
        soup = page(url, cache / f"star{year}-group-{group}.htm")
        expected = int(re.search(r"查詢結果\s*[:：]\s*(\d+)\s*筆", soup.get_text(" ", strip=True))[1])
        rows = soup.select('td[title="校系名稱及代碼"]')
        if len(rows) != expected:
            raise ValueError(f"Bad row count for {url}")
        for cell in rows:
            tr = cell.parent
            school, name, identifier = cell.stripped_strings
            code = re.fullmatch(r"\((\d{5})\)", identifier)[1]
            if code in records:
                raise ValueError(f"Duplicate official code {code}")
            values = [integer_or_label(tr.find("td", title=h).get_text(strip=True)) for h in HEADERS[1:]]
            records[code] = ([school, name, *values], urljoin(url, tr.a["href"]))
    return records, urljoin(index, entry.select_one('a[href$="/FindColPercent.htm"]')["href"])


def school_ranks(rank_url, cache, year):
    ranks = {}
    for percent in [20, 30, 40, 50]:
        soup = page(urljoin(rank_url, "FindColShow.php"), cache / f"star{year}-rank-{percent}.htm",
                    f"spercent={percent}", rank_url)
        if f"全校排名為前{percent}%" not in soup.get_text(strip=True):
            raise ValueError(f"Unexpected ranking page for {percent}%")
        for a in soup.select('a[href^="ShowSchGsd.php?colno="]'):
            code = a["href"].split("=")[-1]
            if code in ranks:
                raise ValueError(f"Duplicate rank for school {code}")
            ranks[code] = percent
    return ranks


def lines(cell):
    # Preserve official line breaks without splitting inline symbols such as 均標◎.
    for br in cell.select("br"):
        br.insert_before("\n")
        br.unwrap()
    return [s.strip() for s in cell.get_text().splitlines() if s.strip()]


def parse_rules(soup, code, values):
    school, name, quota, extra, group, choices, extra_choices = values
    rows = [tr.find_all(["td", "th"], recursive=False) for tr in soup.select("tr")]
    by_label = {row[0].get_text(strip=True): row for row in rows if row}
    id_row = by_label["校系代碼"]
    if (id_row[1].get_text(strip=True) != code or list(rows[0][0].stripped_strings) != [school, name]
            or by_label["學群類別"][1].get_text(strip=True) != group):
        raise ValueError("Department identity mismatch")
    expected = [quota, choices, extra, extra_choices]
    actual = [integer_or_label(row[1].get_text(strip=True)) for row in rows
              if row[0].get_text(strip=True) in ("招生名額", "外加名額", "可選填志願數", "可填志願數")]
    if actual != expected:
        raise ValueError(f"Detail/list mismatch: {actual} vs {expected}")
    subjects, standards = lines(id_row[2]), lines(id_row[3])
    if len(subjects) != len(standards) or len(subjects) != 7:
        raise ValueError("Unaligned GSAT subjects")
    medical = group == "第八類學群"
    criteria = []
    for line in lines(id_row[4] if medical else rows[1][-2 if len(id_row) == 6 else -1]):
        m = re.fullmatch(r"(\d+)、(.+)", line)
        if not m or int(m[1]) != len(criteria) + 1:
            raise ValueError(f"Bad criterion {line}")
        criteria.append({"order": int(m[1]), "item": m[2]})
    note = next(row[i+1] for row in rows for i,c in enumerate(row[:-1]) if c.get_text(strip=True) == "備註")
    result = dict(requirements=[dict(subject=s, standard=v, min_level=None) for s,v in zip(subjects, standards)],
                  criteria=criteria, notes="\n".join(lines(note)), practical_reqs=[])
    if not medical and len(id_row) == 6:
        items, standards = lines(id_row[4]), lines(id_row[5])
        if len(items) != len(standards):
            raise ValueError("Unaligned practical subjects")
        result["practical_reqs"] = [dict(item=k, standard=v) for k,v in zip(items, standards)]
        result["practical_notes"] = "\n".join(lines(rows[1][-1]))
    if medical:
        result["second_stage"] = {
            "items": lines(id_row[5]), "weights": lines(id_row[6]),
            "schedule": lines(by_label["招生名額"][2]),
            "instructions": "\n".join(lines(by_label["外加名額"][-1])),
            "expected_candidates": [row[1].get_text(strip=True) for row in rows if row[0].get_text(strip=True)=="預計甄試人數"],
            "fee": by_label["指定項目甄試費"][1].get_text(strip=True),
            "notification_date": rows[-1][1].get_text(strip=True),
        }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("year", type=int)
    parser.add_argument("--audit-only", action="store_true")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args()
    year = args.year
    cache = args.cache or ROOT / "data/prospectus_cache" / str(year)
    records, rank_url = official_list(year, cache)
    mapping = read_mapping(year)
    differences = [(k, mapping.get(k), records.get(k, (None,))[0])
                   for k in sorted(mapping.keys() | records.keys()) if mapping.get(k) != records.get(k, (None,))[0]]
    if differences:
        raise ValueError(f"{len(differences)} differences (xlsx vs official): {differences[:12]}")
    print(f"{year}: {len(records)} official mapping rows match")
    if args.audit_only:
        return
    ranks = school_ranks(rank_url, cache, year)
    if set(ranks) != {code[:3] for code in records}:
        raise ValueError("Incomplete school rank coverage")
    entries = []
    for code, (values, url) in sorted(records.items()):
        school, name, quota, extra, group, choices, extra_choices = values
        try:
            rules = parse_rules(page(url, cache / "details" / f"{code}.htm"), code, values)
        except Exception as exc:
            raise ValueError(f"Invalid department page {url}: {exc}") from exc
        for is_extra, seats, limit in [(False, quota, choices), (True, extra, extra_choices)]:
            if seats == "無":
                continue
            if not isinstance(seats, int) or not isinstance(limit, int):
                raise ValueError(f"Invalid quotas {code}: {seats}, {limit}")
            entries.append(dict(schema_version=SCHEMA_VERSION, year=year, school_id=code[:3], school_name=school,
                                dept_id=code, dept_name=name + ("【外加】" if is_extra else ""),
                                group=group, group_source="prospectus", quota=seats, max_choices=limit,
                                is_extra_quota=is_extra, phase="prospectus", source_url=url,
                                school_rank_limit=ranks[code[:3]], **rules))
    path = v2_path(str(year))
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)
    print(f"{len(entries)} published quota entries in {path}")


if __name__ == "__main__":
    main()
