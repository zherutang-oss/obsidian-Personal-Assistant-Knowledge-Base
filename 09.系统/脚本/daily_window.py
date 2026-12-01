"""协调同一台电脑上多个助理窗口的短时写入。运行 --help 查看入口。"""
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
    """在锁内重新读取当日日记，只向工作记录区补一行。"""
    if not entry.strip() or len(entry.splitlines()) != 1:
        raise ValueError("请提供单行记录")
    path = ROOT / "00.I/日记" / day.strftime("%Y/%m/%Y-%m-%d.md")
    if path.exists():
        with path.open(encoding="utf-8", newline="") as stream:
            original = stream.read()
    else:
        template = (ROOT / "09.系统/模板/日记.md").read_text(encoding="utf-8")
        original = template.replace("{{date:YYYY-MM-DD}}", day.isoformat())
    # 排除围栏代码块，避免正文中的示例标题被当作日记分区。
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
        elif heading == "## 今天做了什么":
            if start is not None:
                raise ValueError("日记有重复的工作记录区，请核对文件")
            start = index + 1
        elif start is not None and end is None and re.match(r"^#{1,2}\s", heading):
            end = index
    if start is None:
        raise ValueError("日记缺少「今天做了什么」，请核对文件")
    end = len(lines) if end is None else end
    bullet = "- " + entry.strip()
    if any(line.rstrip() == bullet for line in lines[start:end]):
        print("已有同一条记录")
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
    print("已追加", path.relative_to(ROOT))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    append = commands.add_parser("append", help="从模板创建或向当日日记追加单行事实，完全相同的记录仅保留一次")
    append.add_argument("day", type=date.fromisoformat)
    append.add_argument("entry")
    run = commands.add_parser("run", help="在库根持锁执行一次短命令，命令须在锁内读取、核对并更新文件")
    run.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.action == "run" and not args.command:
        parser.error("run 需要一个命令")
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
