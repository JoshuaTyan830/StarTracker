"""Validate normalized star data and public copies."""
import argparse
import json
import sys
from group_mapping import MAPPING_YEARS, workbook

from pipeline_config import PUBLISHED_YEARS, GSAT_STATS_FILE, PUBLIC_DATA, STARS_DIR, v2_path

MEDICAL_KEYWORDS = ("醫學", "牙醫", "中醫", "藥學", "獸醫", "口腔")


def validate_year(year: str) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    v2 = v2_path(year)
    public = PUBLIC_DATA / "stars" / f"{year}.json"

    if not v2.exists():
        return [f"{year}: missing {v2}"], []

    if not public.exists():
        errors.append(f"{year}: missing public copy")

    data = json.loads(v2.read_text(encoding="utf-8"))
    if public.exists():
        public_data = json.loads(public.read_text(encoding="utf-8"))
        if data != public_data:
            errors.append(f"{year}: v2/public data mismatch ({len(data)} vs {len(public_data)})")

    unknown = sum(1 for d in data if not d.get("group"))
    if unknown:
        msg = f"{year}: {unknown} departments without group ({100 * unknown / len(data):.1f}%)"
        if int(year) >= 114:
            errors.append(msg)
        else:
            warnings.append(msg)

    mapping = workbook(int(year)) if int(year) in MAPPING_YEARS else None
    for d in data:
        if mapping is not None:
            record = mapping.get(d["dept_id"])
            if not record or record[4] != d["group"]:
                errors.append(f"{year}/{d['dept_id']}: group differs from same-year workbook")
        if d.get("group") == "第八類學群" and not any(k in d["dept_name"] for k in MEDICAL_KEYWORDS):
            errors.append(f"{year}/{d['dept_id']}: suspicious 第八類 {d['dept_name']}")
        if not d.get("group") and d.get("group_source") != "unknown":
            errors.append(f"{year}/{d['dept_id']}: missing group with nonempty evidence")

    return errors, warnings


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate StarTracker normalized data")
    parser.add_argument("--year", help="Single academic year")
    parser.add_argument("--all", action="store_true", help="Validate years 106-116")
    args = parser.parse_args()

    years = PUBLISHED_YEARS if args.all else ([args.year] if args.year else PUBLISHED_YEARS)

    all_errors: list[str] = []
    all_warnings: list[str] = []
    for year in years:
        errors, warnings = validate_year(year)
        all_errors.extend(errors)
        all_warnings.extend(warnings)

    if not (PUBLIC_DATA / GSAT_STATS_FILE.name).exists():
        all_errors.append(f"missing public {GSAT_STATS_FILE.name}")

    if all_warnings:
        print("⚠️  Warnings:")
        for warning in all_warnings:
            print(f"  - {warning}")

    if all_errors:
        print("❌ Validation failed:")
        for issue in all_errors:
            print(f"  - {issue}")
        sys.exit(1)

    print(f"✅ Validation passed for {len(years)} year(s)")
    if all_warnings:
        print(f"   ({len(all_warnings)} warning(s) above)")


if __name__ == "__main__":
    main()
