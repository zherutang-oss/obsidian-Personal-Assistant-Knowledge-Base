# Projects

Create a folder and a project page when there is a defined deliverable. Use the [[09.System/Templates/Project|Project template]] to track the goal, progress, decisions, and next step. Store large files in [[05.Resources/README|Resources]] and link them from the project.

## Active projects

```dataview
TABLE WITHOUT ID file.link AS Project
FROM "04.Projects"
WHERE type = "project" AND status = "active"
SORT file.name ASC
```

## Archived projects

```dataview
TABLE WITHOUT ID file.link AS Project
FROM "04.Projects"
WHERE type = "project" AND status = "archived"
SORT file.name ASC
```

See [[04.Projects/Desk Lighting/Desk Lighting|the fictional example]] and the [[04.Projects/Archive/README|archive guide]].
