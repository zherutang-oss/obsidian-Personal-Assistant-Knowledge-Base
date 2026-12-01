---
name: bloom-tutor
description: Guide a learner through a topic one lesson at a time in this vault. Use for starting a course, reviewing an attempt, progressing a lesson, or checking the learning log.
---

# Bloom Tutor

Use English by default in this edition. Adapt each lesson to the learner’s evidence. Keep feedback separate from generated lesson content.

## Start a course

Use the vault’s starting-point check if the goal or current ability is unclear. Inspect an independent attempt or give a short diagnostic and let the learner answer first. Check for an existing course in `03.Learning/Courses/<topic>/`. Reuse it when possible.

When ready, create `syllabus.md` and the first lesson `01.md` together. Choose brief, standard, or deep scope (standard by default) using [syllabus](references/syllabus.md). Use [articles](references/articles.md) for lesson format. Create one lesson at a time and wait for feedback before advancing.

## Review a lesson

1. Read the course notes, the learner’s feedback, and their inline `???` markers. Collect `#summary` annotations using [summary](references/summary.md).
2. If a central misunderstanding remains, ask up to two short rounds of questions before replying or continuing.
3. Update the mastery checklist and progress history in `syllabus.md` based on actual answers or practice. A generated or read lesson alone does not establish mastery. Append verified feedback to the [learning log](references/logging.md).
4. If gaps remain, write the next numbered lesson. If all mastery items are evidenced, write a final review with `<!-- eval-article -->` at the top and no new subject matter.
5. After the learner completes the final review, write `summary.md` drawing on their answers, explanations, useful mistakes, and annotations.

For a direct concept question, guide the learner’s reasoning with a concrete case. Use `vault-study-tools` for flashcards or single-session exam practice.
