# obsidian-Personal Assistant Knowledge Base · User guide

The personal area connects a daily event to a next step, a later check-in, and a monthly review. This guide uses a fictional desk-lighting exercise with example dates and spending.

## First use

Open this folder as a vault in Obsidian and as a workspace in Codex. In Codex say **“Read AGENTS.md and walk me through the fictional day.”** Try it before filling in the [personal profile](00.Personal/Profile/Profile.md). Enable the [bundled plugins](09.System/Third-party/Plugins.md) for computed views.

## Personal area and Daily Assistant

![Personal home links to journal, spending, and reviews](05.Resources/Screenshots/01-personal-home.png)

The [Personal home](00.Personal/README.md) links to your profile, journal, spending, and reviews. The assistant starts with [Daily Assistant](09.System/Rules/Daily-Assistant.md) and looks for the original notes that matter to your request.

| Say | What happens |
|---|---|
| “Record that I took two comparison photos today.” | The event goes in the daily note, with a link to the project. |
| “I’ll select the photos tomorrow. Make it a task.” | The commitment gets a local due date and a task in Actions or the project page. |
| “I might make a lighting tutorial.” | Discuss it first. Save it in Ideas if you want to keep it. |
| “End today.” | The assistant re-reads the journal, open tasks, and project page, then writes what is done and what comes next. |

An observation worth checking gets one task linked to the original note, normally two calendar days later. Closing the day again adds only new events. A new session picks up from the same files. Request a notification separately if you want an active alert.

![Fictional Daily Assistant prompts, destinations, and a follow-up](05.Resources/Screenshots/02-daily-assistant.png)

## Journal

Use the daily note command or place a note at `00.Personal/Journal/YYYY/MM/YYYY-MM-DD.md` using the daily note template. Save finished work and its links in **What I did today**. Keep your own words in **Notes and feelings** and **My response**. Assistant observations include a concrete event and a tentative interpretation.

In the [fictional journal](<00.Personal/Journal/Example - A lighting exercise.md>), moving the lamp made the change in the rim visible. The assistant wonders whether quick feedback made the experiment engaging. The learner says the part they liked was changing only one condition. A review can link to that response and check it against later examples.

![Fictional journal with evening review, assistant observations, and the user response](05.Resources/Screenshots/03-journal.png)

## Spending and the monthly ledger

Expand **Today's spending** in the correct daily note. Choose **Regular payment**, **Top-up**, or **Deduct prepaid balance**. A top-up records the cash paid and the balance credited. A deduction records how much was used. The English edition displays example amounts in dollars.

| Example | Cash paid | Prepaid used | Balance after use |
|---|---:|---:|---:|
| Add $100 and use $20 on the same day | $100 | $20 | $80 |
| Use $30 from the existing balance later | $0 | $30 | $50 |

[Spending](00.Personal/Spending.md) shows the same entries across months and filters by name, category, and dates. The balance column means the balance just after that transaction, so past entries can show different amounts. To establish a missing starting balance, verify it and enter a **Reconcile balance** record in the corresponding daily note. Deleting a combined top-up and deduction removes both parts and recalculates later balances.

In the demo, the April report includes $100 for a top-up and $18 for a prop. The cross-month view also includes $8 paid in May, for $126 in cash paid, while the April report shows $118. Both views distinguish cash paid from the $50 deducted from prepaid balance.

![Spending across April and May with individual balances after use](05.Resources/Screenshots/04-spending.png)

## Monthly review

Create a `YYYY-MM.md` note under `00.Personal/Reviews/Monthly` and insert the monthly report template. The plugin reads the matching month’s charges and prepaid use. Link the journal, learning feedback, and project result to explain what happened. Compare your interpretation with the profile. Put a confirmed change back in the profile, an action in Tasks, and a new project decision on its project page.

![April monthly review connects evidence and charted spending](05.Resources/Screenshots/05-monthly-review.png)

## How the seven areas connect

| Area | Example from the same exercise | Link back to |
|---|---|---|
| Personal | Record moving the lamp, review the habit at month-end, and confirm a preference. | Journal and profile |
| Knowledge | Explain why changing one variable makes a comparison easier to interpret. | Original exercise and practice evidence |
| Actions | Select two photos by Friday, then revisit the assistant observation. | Project and original observation |
| Learning | Answer the comparison question and use feedback to plan the next exercise. | Original source and practice |
| Projects | Deliver two photos and a sentence about the light, with a next step and completion criteria. | Assets and decisions on the project page |
| Resources | Keep the exercise and images where the notes can all reference one copy. | Source material |
| System | Reuse a daily note template, review rules, and the read-only checker. | Templates, rules, and brief handoffs |

The source begins in [Resources](05.Resources/README.md). The attempt stays in [Learning](03.Learning/README.md). An understood method goes to [Knowledge](01.Knowledge/README.md). [Projects](04.Projects/README.md) holds the deliverable, and [Actions](02.Actions/README.md) can display its open tasks. The monthly review links to these records and carries the next decision forward.

### Knowledge

![The technique, prior evidence, and its limits](05.Resources/Screenshots/06-knowledge.png)

### Actions

![Shared tasks from Actions and a project](05.Resources/Screenshots/07-actions.png)

### Learning

![Independent practice and the next exercise](05.Resources/Screenshots/08-learning.png)

### Projects

![Deliverable, completion criteria, and next step](05.Resources/Screenshots/09-projects.png)

### Resources

![The original exercise referenced by other areas](05.Resources/Screenshots/10-resources.png)

### System

![Templates, rules, and checking instructions](05.Resources/Screenshots/11-system.png)

## Troubleshooting

- For an unrendered task or spending block, confirm the relevant community plugin is enabled in this vault.
- For a missing daily note or monthly report, check its full folder and file name against the guide above.
- Run `python3 09.System/Scripts/check_vault.py` to check links and required configuration without writing to the vault.
