# Data Model: Review of Agent Changes in Word and Excel

## Place on the disk

```text
$DSH_HOME/data/dsh-office-live/
├── settings.json                    # new: { "review": true }
├── drafts/, history/, templates/    # as before
└── reviews/                         # new; only the user can read it
    ├── report-<ID of conversation>.json   # decisions of ended reviews, for the next message to the agent
    └── <ID of conversation and file>/
        ├── review.json
        ├── draft-<checksum>.<docx|xlsx>   # the draft that the lines of review.json belong to
        └── before-<number>.<docx|xlsx>    # copy of the draft before an agent call
```

The ID is a checksum of the conversation and the path, as in `history/`. No program deletes this folder because of its
age. Version 0.4.0 does not know it and leaves it alone.

## Review (`review.json`)

| Field | Meaning |
| --- | --- |
| `format` | 1. A higher number, or a file that cannot be read, stops with a message and changes nothing |
| `session`, `path`, `file`, `kind` | Conversation, name in the workspace, full path, `docs` or `sheets` |
| `base` | Checksum of the original at the start |
| `draft` | Name of the draft in this folder, or `null` before the first one |
| `ours` | Its checksum. The working file of the editor is different: the user edited it |
| `edited` | `false`, or the number of the last agent call before the last edit of the user |
| `calls` | List of agent calls. The first call writes the file; a review with no call does not exist |
| `changes` | List of changes |
| `starting` | Number of a call that has begun and not ended. Only there after a sudden stop |
| `report` | Decisions that the agent has not got yet: place and decision, no content |

## Agent call

| Field | Meaning |
| --- | --- |
| `number`, `time` | Order and time |
| `before` | The lists `changes` and `report`, and `edited`, at that time. The copy of the draft is `before-<number>` |

A call is in the list from its start. While it runs, `starting` has its number.

## Change

| Field | Excel | Word |
| --- | --- | --- |
| `id` | Own ID | Own ID |
| `call` | Number of the agent call | Same |
| Place | Sheet and cell | `block`, the number of the block. A moved one has `moved: true` and `from`, its old number, too |
| `old` | Shown text, value when it is different from the text, and formula | Deleted text. For a new format or a move, the same text as `new` |
| `new` | The same | Inserted text |
| `data` | Full old cell data with its format, only for the editor | |
| `mark` | | Time and kinds, and `parts` when the user cut the change into several ones, to find the mark again. The editor finds equal changes by their order |
| `agent` | | Only when the user typed in the change: `old` and `new` as the agent wrote them |
| `state` | See below | See below |

A batch is one change with `batch: true`, for a call that can be decided only as a whole. It has no old and new content:

| Field | Meaning |
| --- | --- |
| `kinds` | Keys: `sort`, `rows`, `cells`, `format`, `rich`, `formula`, `sheet`, `page`, `header`, `watermark`, `style`, `paragraph`, `comment`, `footnote`, `endnote`, `chart`, `table`, `filter`, `protected`, `other` |
| `cells` | Excel: sheet and cell of each cell that it wrote |
| `count`, `since`, `until` | Word: the number of its marks, and the times of the call, to find them |
| `parts` | Word: the lines of `earlier` that still have marks. They follow the text, and **Keep** of the batch takes them too |
| `earlier` | IDs of the lines that it wrote over, changed, or deleted. They are a part of the batch and not in the list any more |

A sort is always a batch. The editor writes a small one cell by cell and names no kind, so the host knows it from the names in the action.

### States

```text
open ──Keep──────────────▶ kept
open ──Discard───────────▶ discarded
open ──user edits it─────▶ edited      (the value of the user stays; also when its row or column is deleted)
edited ──user undoes it──▶ open        (only while the review is open and the page is the same)
open ──user decides with the buttons of Word──▶ edited
open ──new content equals the old one─────────▶ (the line goes away)
```

A kept or discarded change does not go back to open, except when a batch from before it is discarded (R5). When an edit is undone, its
entry goes out of `report` too, if the agent has not got it yet.

### Rules

- The lines on the disk always belong to the draft on the disk. The host asks the editor for the present places (Excel) before
  each step. It writes the draft under a new name first, then `review.json` with this name and its checksum, and then removes the old draft.
  A stop at each step leaves the old pair or the new pair.
- While the user works, the host stores a new pair at most every 10 seconds. The text in a cell that is still open is not an edit yet.
- The page tells of each save, also of the ones of the host. After this message, the host never starts another save of the draft. If the page saved
  on its own, the host stores the new pair, or it leaves this to the next draft when the user already typed on.
- When rows or columns move, the editor changes the places, and the formulas of `old` and `new`. This is no edit of the user.
- A second change of the same cell keeps the first `old` and `data`.
- An old mark of the agent, from before the review, is never a change.
- A text that the user types in a Word change is a part of it, and the line stays open. **Discard** then asks first. When the text is again the one
  that the agent wrote, there is no question.
- A decision names the ID and the content that the user saw. If the content is different now, nothing happens, and the list
  is loaded again.

## Life of a review

| From | Event | To |
| --- | --- | --- |
| none | An agent change, and the switch is on. What the user typed before it goes to the original first, as in version 0.4.0, so that a review starts with a draft that is equal to the original | open |
| open | An agent call fails, gives no answer, or is refused | open, or none when it was the first call. The copy from before the call opens |
| open | A decision, and open changes are left | open |
| open | **Discard** of a batch | The state from before it: open, or none when there was no change before it. The last draft goes to the version list. A line whose decision went back is open again |
| open or decided | A stop, and a later start | The same, with the last pair. An unfinished agent call is removed |
| open | Last decision; nothing was kept and the user edited nothing | none. Nothing is written, the last draft goes to the version list, and the original opens again |
| open | Last decision; something was kept or edited | decided |
| decided | The save works | none. The folder is deleted after the save |
| decided | The original changed in the meantime | decided, with a conflict. "Keep my version" is possible now |
| decided | The save fails | decided. The user can try again |
| open or decided | The original was moved or deleted | No change. The user can save a copy |
| open, not readable | The user confirms "Open the original file" | none. The draft goes to the version list first, or the last copy from before a call when there is no draft |
| open or decided | The user confirms an older version or the version of the disk | none. The draft goes to the version list first |

## Setting

`settings.json` has `review`. Only the value `false` turns the review off, so it is on when the file or the field is missing or cannot be
read. Other fields stay. A change has an effect on the next agent call. An open review stays, and until it ends, the next changes of
this file go to it too.

## Note for the agent

| Field | Example |
| --- | --- |
| File | `budget.xlsx` |
| Place | `Sheet1!C4`, `block 7`, `rows on Sheet1` |
| Decision | kept, discarded, changed by the user, or open again (after the **Discard** of a batch) |

At most 50 places, then only the counts. It never has text or a value of the document.

The entries are in `report` of the review. When the review ends, they go to `report-<ID>.json`, or, when the user left the review for
another version, one entry says only that. The step before the next message takes them all, also for files that are not open, and
deletes them, so each decision comes one time. A fault with this file stops neither a save nor a turn.
