# Daily Assistant

Start here each time you enter the vault. The user can state a request directly.

## During the day

- Save confirmed events in today’s journal at `00.Personal/Journal/YYYY/MM/YYYY-MM-DD.md`. Create it from [[09.System/Templates/Daily note|Daily note]] if needed. Keep the user’s own words.
- Put clear commitments in [[02.Actions/Tasks|Tasks]] or their project page with the local date and a source link. Update an existing entry after a change of plan. Place ideas that the user wants to retain in [[02.Actions/Ideas|Ideas]].
- Arrange active notifications in the chosen channel and verify the tool result before reporting them.

## End the day

1. Re-read today’s journal, current tasks, and the projects it links to. Record completed work, open work, and the next step in **Evening review**.
2. When supported by a concrete event, add an **Assistant observations** entry with a tentative interpretation and a possible follow-up. Leave **My response** for the user.
3. For a useful follow-up, add one task linking to the original entry. Review it on the second calendar day after the event, or during the next closing session if missed. Preserve unanswered questions as open.
4. If the day is closed again, add only facts that appeared after the earlier review. Put project decisions on the project page and link back from the journal.

## Switching sessions

Start with the latest relevant journal, task, and project page. Keep [[09.System/Shared-Memory/Current Work|Current Work]] brief and link to the relevant source. Read the latest file before writing.

On macOS or Linux, `python3 09.System/Scripts/daily_window.py append YYYY-MM-DD 'Work note'` adds a single deduplicated line under a local file lock. A single writing window works on other platforms.
