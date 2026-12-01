"""Coordinate short writes by multiple assistants on one machine. See --help."""
import argparse
from datetime import date
import fcntl
import os
from pathlib import Path
import re
import shutil
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[2]


def append_event(day, entry):
    """Reload the daily note under the lock and append one work entry."""
    if not entry.strip() or len(entry.splitlines()) != 1:
        raise ValueError("Provide a single line.")
    path = ROOT / "00.Personal/Journal" / day.strftime("%Y/%m/%Y-%m-%d.md")
    if path.exists():
        with path.open(encoding="utf-8", newline="") as stream:
            original = stream.read()
    else:
        template = (ROOT / "09.System/Templates/Daily note.md").read_text(encoding="utf-8")
        original = template.replace("{{date:YYYY-MM-DD}}", day.isoformat())
    # Skip fenced code so example headings are not treated as diary sections.
    lines = original.splitlines(keepends=True)
    start = end = None
    fence = ""
    for index, line in enumerate(lines):
        heading = line.rstrip()
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})", heading)
        if fence:
            if re.fullmatch(r" {0,3}" + fence[0] + "{" + str(len(fence)) + ",}", heading):
                fence = ""
        elif marker:
            fence = marker[1]
        elif heading == "## What I did today":
            if start is not None:
                raise ValueError("The daily note has duplicate work sections.")
            start = index + 1
        elif start is not None and end is None and re.match(r"^#{1,2}\s", heading):
            end = index
    if start is None:
        raise ValueError("The daily note is missing What I did today.")
    end = len(lines) if end is None else end
    bullet = "- " + entry.strip()
    if any(line.rstrip() == bullet for line in lines[start:end]):
        print("Already recorded.")
        return
    newline = "\r\n" if "\r\n" in original else "\n"
    while end > start and not lines[end - 1].strip():
        end -= 1
    prefix = "".join(lines[:end])
    if not prefix.endswith("\n"):
        prefix += newline
    if end == start:
        prefix += newline
    content = prefix + bullet + newline + "".join(lines[end:])
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, prefix=".daily-", delete=False) as stream:
        temp = Path(stream.name)
    try:
        temp.write_bytes(content.encode("utf-8"))
        if path.exists():
            shutil.copystat(path, temp)
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)
    print("Appended", path.relative_to(ROOT))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    append = commands.add_parser("append", help="Create or append one deduplicated line to a daily note.")
    append.add_argument("day", type=date.fromisoformat)
    append.add_argument("entry")
    run = commands.add_parser("run", help="Run a short command at the vault root while holding the lock. Re-read files before updating.")
    run.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.action == "run" and not args.command:
        parser.error("run requires a command.")
    fd = os.open(ROOT, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        if args.action == "append":
            append_event(args.day, args.entry)
        else:
            os.chdir(ROOT)
            os.set_inheritable(fd, True)
            os.execvp(args.command[0], args.command)
    finally:
        os.close(fd)


if __name__ == "__main__":
    main()
