"""Convert a Bob release_snapshot to Markdown and the dashboard's JSON resource."""
import argparse
import json
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "release-engine"))
from src.assessment import assess
from src.report_generator import generate_report


def atomic_write(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temp = Path(handle.name)
    try:
        temp.write_text(data, encoding="utf-8")
        temp.replace(path)
    finally:
        if temp.exists():
            temp.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot_file", type=Path)
    parser.add_argument("--repository", help="Stable repository identity, e.g. owner/project")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "reports")
    parser.add_argument("--no-write", action="store_true")
    args = parser.parse_args()
    try:
        snapshot = (json.load(sys.stdin) if str(args.snapshot_file) == "-" else
                    json.loads(args.snapshot_file.read_text(encoding="utf-8-sig")))
    except (ValueError, OSError) as exc:
        parser.exit(2, f"Unable to read snapshot: {exc}\n")
    report = assess(snapshot, args.repository)
    markdown = generate_report(report, output_dir=False)
    if args.no_write:
        print(markdown)
    else:
        args.output_dir.mkdir(parents=True, exist_ok=True)
        atomic_write(args.output_dir / (report.run_id + ".md"), markdown)
        atomic_write(args.output_dir / (report.run_id + ".json"), report.to_json())
        print(report.run_id)
    return 2 if report.decision == "ASSESSMENT INCOMPLETE" else 0


if __name__ == "__main__":
    sys.exit(main())
