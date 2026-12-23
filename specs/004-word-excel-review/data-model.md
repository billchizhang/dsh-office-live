# Data Model: Review of Agent Changes in Word and Excel

## Place on the disk

```text
$DSH_HOME/data/dsh-office-live/
├── settings.json                    # new: { "review": true }
├── drafts/, history/, templates/    # as before
└── reviews/<ID of conversation and file>/      # new; only the user can read it
    ├── review.json
    └── before-<number>.<docx|xlsx>  # copy of the draft before an agent call
```

The ID is a checksum of the conversation and the path, as in `history/`. No program deletes this folder because of its
age. Version 0.4.0 does not know it and leaves it alone.

## Review (`review.json`)

| Field | Meaning |
| --- | --- |
| `format` | 1. A higher number stops with a message and changes nothing |
| `session`, `path`, `file`, `kind` | Conversation, name in the workspace, full path, `docs` or `sheets` |
| `base` | Checksum of the original at the start |
| `draft` | Place of the present draft |
| `ours` | Checksum of the draft after the last action of the host. Different: the user edited it |
| `edited` | The user edited something since the start |
| `calls` | List of agent calls |
| `changes` | List of changes |
| `starting` | Number of a call that has begun and not ended. Only there after a sudden stop |
| `report` | Decisions that the agent has not got yet |

## Agent call

| Field | Meaning |
| --- | --- |
| `number`, `time` | Order and time |
| `before` | Copy of the draft, and the lists `changes` and `report` at that time |
| `batch` | `true` when the call can be decided only as a whole |
| `kinds` | For a batch: keys such as `sort`, `rows`, `format`, `page`, `style`, `header`, `chart`, `protected`, `other` |

## Change

| Field | Excel | Word |
| --- | --- | --- |
| `id` | Own ID | Own ID |
| `call` | Number of the agent call | Same |
| Place | Sheet and cell | Number of the block, or "header", "note" |
| `old` | Shown text and formula | Deleted text |
| `new` | Shown text and formula | Inserted text |
| `cell` | Full old cell data with its format, only for the editor | |
| `mark` | | Kind, time, and place in the order, to find the mark again |
| `state` | See below | See below |

A batch is one change with no old and new content, but with its kinds and its cells.

### States

```text
open ──Keep──────────────▶ kept
open ──Discard───────────▶ discarded
open ──user edits it─────▶ edited      (the value of the user stays)
open ──user decides with the buttons of Word──▶ edited
open ──new content equals the old one─────────▶ (the line goes away)
```

A decided change does not go back to open, except when a batch from before it is discarded (R5).

### Rules

- A second change of the same cell keeps the first `old` and `cell`.
- An old mark of the agent, from before the review, is never a change.
- If the text of a Word change is not the one that the agent wrote, **Discard** asks first.
- A decision names the ID and the content that the user saw. If the content is different now, nothing happens, and the list
  is loaded again.

## Life of a review

| From | Event | To |
| --- | --- | --- |
| none | An agent change, and the switch is on | open |
| open | A decision, and open changes are left | open |
| open | Last decision; nothing was kept and the user edited nothing | none. Nothing is written, and the original opens again |
| open | Last decision; something was kept or edited | decided |
| decided | The save works | none. The folder is deleted after the save |
| decided | The original changed in the meantime | decided, with a conflict. "Keep my version" is possible now |
| decided | The save fails | decided. The user can try again |
| open or decided | The original was moved or deleted | No change. The user can save a copy |
| open or decided | The user confirms an older version or the version of the disk | none. The draft goes to the version list first |

## Setting

`settings.json` has `review`, which is `true` when the file or the field is missing. A change has an effect on the next
agent call. An open review stays.

## Note for the agent

| Field | Example |
| --- | --- |
| File | `budget.xlsx` |
| Place | `Sheet1!C4`, `block 7`, `rows on Sheet1` |
| Decision | kept, discarded, changed by the user |

At most 50 places, then only the counts. It never has text or a value of the document.
