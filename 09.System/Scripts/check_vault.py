"""Run from any directory. This checker is read-only."""
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PLUGINS = ("obsidian-spaced-repetition", "dataview", "obsidian-tasks-plugin", "diary-expense-book")


def read_config(relative_path):
    return json.loads((ROOT / relative_path).read_text(encoding="utf-8"))


def check_links():
    notes = [p for p in ROOT.rglob("*.md") if not any(
        part.startswith(".") for part in p.relative_to(ROOT).parts
    ) and "Third-party" not in p.relative_to(ROOT).parts]
    by_name = defaultdict(list)
    for path in notes:
        by_name[path.stem].append(path)
    problems = []
    for note in notes:
        content = note.read_text(encoding="utf-8-sig")
        content = re.sub(r"^`{3}[^\n]*\n.*?^`{3}[^\n]*", "", content, flags=re.M | re.S)
        content = re.sub(r"`[^`\n]*`", "", content)
        for raw in re.findall(r"\[\[([^\]\n]+)\]\]", content):
            target = raw.replace("\\|", "|").split("|")[0].split("#")[0].strip()
            if not target or "{{" in target:
                continue
            candidates = [ROOT / target, note.parent / target]
            if any(p.is_file() or Path(str(p) + ".md").is_file() for p in candidates):
                continue
            if "/" not in target and len(by_name[Path(target).stem]) == 1:
                continue
            problems.append(f"{note.relative_to(ROOT)} → {raw}")
    return len(notes), problems


def main():
    count, problems = check_links()
    try:
        enabled = read_config(".obsidian/community-plugins.json")
        for name in PLUGINS:
            folder = ROOT / ".obsidian" / "plugins" / name
            if name not in enabled or not (folder / "main.js").is_file():
                problems.append(f"Plugin disabled or missing: {name}")
            if read_config(folder / "manifest.json").get("id") != name:
                problems.append(f"Plugin ID mismatch: {name}")
        diary = read_config(".obsidian/daily-notes.json")
        for key, check in [("template", Path.is_file), ("folder", Path.is_dir)]:
            if not diary.get(key) or not check(ROOT / diary[key]):
                problems.append(f"Daily note target missing: {key}")
        templates = read_config(".obsidian/templates.json").get("folder")
        if not templates or not (ROOT / templates).is_dir():
            problems.append("Template directory missing or misconfigured.")
    except (OSError, ValueError, TypeError) as err:
        problems.append(str(err))
    skills = list((ROOT / ".agents" / "skills").glob("*/SKILL.md"))
    required = (
        ".agents/skills/bloom-tutor/SKILL.md",
        ".agents/skills/vault-study-tools/SKILL.md",
        ".agents/skills/bloom-tutor/references/articles.md",
        ".agents/skills/bloom-tutor/references/syllabus.md",
        ".agents/skills/bloom-tutor/references/summary.md",
        ".agents/skills/bloom-tutor/references/logging.md",
        "03.Learning/README.md",
        "03.Learning/learning-log.jsonl",
        "00.Personal/Profile/Profile.md",
        "00.Personal/Profile/Guide.md",
        "05.Resources/To-Understand/README.md",
        ".obsidian/plugins/diary-expense-book/panel.html",
        ".obsidian/plugins/diary-expense-book/styles.css",
        "09.System/Rules/Daily-Assistant.md",
        "09.System/Rules/Public-Edition.md",
        "User-Guide.md",
        "AGENTS.md",
        "09.System/AI-Manual.md",
    )
    for relative in required:
        if not (ROOT / relative).is_file():
            problems.append(f"Missing entry point or teaching file: {relative}")
    print(f"Checked {count} notes, {len(PLUGINS)} plugins, and {len(skills)} skill entry points.")
    for issue in problems:
        print(issue)
    if not problems:
        print("All checks passed.")
    return int(bool(problems))


if __name__ == "__main__":
    raise SystemExit(main())
