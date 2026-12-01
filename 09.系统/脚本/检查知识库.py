"""从任意目录运行。本工具仅检查，不修改文件。"""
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
    ) and "第三方组件" not in p.relative_to(ROOT).parts]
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
                problems.append(f"插件未列入启用配置或缺文件：{name}")
            if read_config(folder / "manifest.json").get("id") != name:
                problems.append(f"插件名称不匹配：{name}")
        diary = read_config(".obsidian/daily-notes.json")
        for key, check in [("template", Path.is_file), ("folder", Path.is_dir)]:
            if not diary.get(key) or not check(ROOT / diary[key]):
                problems.append(f"日记设置找不到目标：{key}")
        templates = read_config(".obsidian/templates.json").get("folder")
        if not templates or not (ROOT / templates).is_dir():
            problems.append("模板目录缺失或配置不符")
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
        "03.学习/README.md",
        "03.学习/learning-log.jsonl",
        "00.I/个人档案/个人档案.md",
        "00.I/个人档案/建立与更新.md",
        "05.资源/待理解/使用方法.md",
        ".obsidian/plugins/diary-expense-book/panel.html",
        ".obsidian/plugins/diary-expense-book/styles.css",
        "09.系统/规则/每日个人助理.md",
        "09.系统/规则/公开版维护.md",
        "使用者说明书.md",
        "AGENTS.md",
        "09.系统/AI操作手册.md",
    )
    for relative in required:
        if not (ROOT / relative).is_file():
            problems.append(f"缺少入口或教学文件：{relative}")
    print(f"检查了 {count} 份笔记、{len(PLUGINS)} 个插件和 {len(skills)} 个技能入口。")
    for issue in problems:
        print(issue)
    if not problems:
        print("检查通过。")
    return int(bool(problems))


if __name__ == "__main__":
    raise SystemExit(main())
