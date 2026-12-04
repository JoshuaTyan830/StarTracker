"""Orchestrate the StarTracker data pipeline."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

from pipeline_config import ALL_YEARS, SAMPLES_DIR, v1_path, v2_path

SCRIPTS_DIR = Path(__file__).resolve().parent
STEPS = ["process", "enrich", "normalize", "manifest", "sample", "copy"]


def run_script(name: str, args: list[str]) -> None:
    script = SCRIPTS_DIR / f"{name}.py"
    cmd = [sys.executable, str(script), *args]
    print(f"\n{'=' * 50}\n▶ {' '.join(cmd)}\n{'=' * 50}")
    subprocess.run(cmd, check=True)


def build_sample(year: str = "115", count: int = 10) -> None:
    src = v2_path(year)
    if not src.exists():
        print(f"⚠️  Sample skipped, missing {src}")
        return

    with src.open(encoding="utf-8") as f:
        data = json.load(f)

    sample = data[:count]
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)
    out = SAMPLES_DIR / f"{year}_sample.json"
    with out.open("w", encoding="utf-8") as f:
        json.dump(sample, f, ensure_ascii=False, indent=2)
    print(f"✅ Wrote sample ({len(sample)} depts) → {out}")


def run_pipeline(years: list[str], start_step: str, skip_process: bool) -> None:
    if any(year not in ALL_YEARS for year in years):
        raise ValueError("歷年錄取表管線僅支援 106–115；放榜前請使用 import_prospectus.py")
    start_idx = STEPS.index(start_step)

    for year in years:
        if start_idx <= STEPS.index("process") and not skip_process:
            run_script("process_all", ["--year", year])

    available = [year for year in years if v1_path(year).exists()]
    if start_idx <= STEPS.index("enrich"):
        from enrich_stars import enrich_year
        for year in available:
            enrich_year(year)  # Reuse workbook indexes across all requested years.
    if start_idx <= STEPS.index("normalize"):
        for year in years:
            if year in available:
                run_script("normalize", ["--year", year])
            else:
                print(f"⚠️  Skip {year}, missing v1")

    if start_idx <= STEPS.index("manifest"):
        run_script("build_manifest", ["--all"])

    if start_idx <= STEPS.index("sample"):
        build_sample("115")

    if start_idx <= STEPS.index("copy"):
        run_script("copy_to_public", ["--all"])


def main():
    parser = argparse.ArgumentParser(description="Run StarTracker data pipeline")
    parser.add_argument("--year", help="Single academic year")
    parser.add_argument("--all", action="store_true", help="Process years 106-115")
    parser.add_argument(
        "--from",
        dest="start_step",
        choices=STEPS,
        default="process",
        help="Start from this step (default: process)",
    )
    parser.add_argument(
        "--skip-process",
        action="store_true",
        help="Skip PDF parsing even when starting from process",
    )
    args = parser.parse_args()

    years = ALL_YEARS if args.all else ([args.year] if args.year else [])
    if not years:
        parser.error("Specify --year or --all")

    run_pipeline(years, args.start_step, args.skip_process)


if __name__ == "__main__":
    main()
