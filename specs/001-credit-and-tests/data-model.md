# Data Model: Credit, Licence, and Tests on Two Platforms

## Fork record (`scripts/fork.json`)

| Field | Value today | Rule |
| --- | --- | --- |
| `fork` | `billchizhang/dsh-office-live` | Used in the line of each changed file |
| `upstream` | `jtliu0416/dsh-office-live` | Used in messages |
| `base` | `2f11366e0239ae5325ada3d97919301d1af80248` | 40 characters, and an ancestor of `HEAD` |
| `copyright` | `Copyright 2026 billchizhang` | In `NOTICE`, below all lines of the first author |

## Changed file

| State against the base | Needs a statement of change? |
| --- | --- |
| Same content | No |
| New file of the fork | No |
| Changed content | Yes |
| New name, same content | No |
| New name, changed content | Yes |
| Deleted | No. The Git history shows it |
| `NOTICE` | It declares its own change in the section of the fork |

The statement is one of these:

1. In the first 5 lines of the file: `Changed in <year> by the fork <fork>`, in the comment form of the file. Line 1 is
   normal. A file that must start with something else, such as `#!`, has it directly below.
2. For a file that cannot hold a comment: its path is in the section of the fork in `NOTICE`.

## Finding

| Field | Meaning |
| --- | --- |
| `rule` | `base`, `licence`, `notice`, or `statement` |
| `file` | The path in the repository |
| `text` | What is wrong and how to correct it, in English and in Chinese |

The check passes only with zero findings.
