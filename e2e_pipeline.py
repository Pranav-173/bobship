"""Convert a Bob release_snapshot to Markdown and the dashboard's JSON resource."""
import argparse
import io
import json
import os
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "release-engine"))
from src.assessment import assess
from src.report_generator import generate_report


def atomic_write(path, data):
    temp = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=path.parent, delete=False
        ) as handle:
            temp = Path(handle.name)
            handle.write(data)
        try:
            os.chmod(temp, 0o644)
        except OSError:
            pass
        temp.replace(path)
    finally:
        if temp is not None and temp.exists():
            temp.unlink()


def _read_snapshot(snapshot_file):
    if str(snapshot_file) == "-":
        if hasattr(sys.stdin, "buffer"):
            raw = sys.stdin.buffer.read().decode("utf-8-sig")
        else:
            raw = sys.stdin.read()
        return json.loads(raw)
    return json.loads(snapshot_file.read_text(encoding="utf-8-sig"))


def _write_stdout(text):
    if hasattr(sys.stdout, "buffer"):
        out = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
        out.write(text + "\n")
        out.flush()
        out.detach()
    else:
        sys.stdout.write(text + "\n")
        sys.stdout.flush()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot_file", type=Path)
    parser.add_argument("--repository", help="Stable repository identity, e.g. owner/project")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "reports")
    parser.add_argument("--no-write", action="store_true")
    args = parser.parse_args(argv)
    try:
        snapshot = _read_snapshot(args.snapshot_file)
    except (ValueError, OSError) as exc:
        parser.exit(2, f"Unable to read snapshot: {exc}\n")
    report = assess(snapshot, args.repository)
    markdown = generate_report(report, output_dir=False)
    if args.no_write:
        _write_stdout(markdown)
    else:
        try:
            args.output_dir.mkdir(parents=True, exist_ok=True)
            atomic_write(args.output_dir / (report.run_id + ".md"), markdown)
            atomic_write(args.output_dir / (report.run_id + ".json"), report.to_json())
        except OSError as exc:
            parser.exit(2, f"Unable to write report: {exc}\n")
        print(report.run_id)
    return 2 if report.decision == "ASSESSMENT INCOMPLETE" else 0


if __name__ == "__main__":
    sys.exit(main())
