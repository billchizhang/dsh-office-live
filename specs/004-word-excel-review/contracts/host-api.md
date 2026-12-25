# Contract: Host Part and Panel

Same address, checks, and size limit as today: `POST /dsh-office-live/api`. All actions need the conversation, and all but
`settings` need the ID of the open document.

## Changed answers

| Action | New |
| --- | --- |
| `open` | `review: { open, count }` when a review from before continues; `elsewhere: { session, count }` when another conversation has one for this file; `recovered: true` when an unfinished agent change was removed |
| `status` | `review: { state, open, version }`. `version` grows with each change of the list |
| `save`, `sync` | In an open review: `{ held: true }`. The draft is saved, and the original is not touched |
| `copy` | Works in an open review. The copy has all open changes, and the panel says so before |
| `keep` | Refused in an open review with `review.unfinished` |
| `restore`, `reload` | In an open review they need `endReview: true`, which the panel sends after a question |
| `refresh` | Does nothing in an open review |

## New actions

| Action | Input | Answer |
| --- | --- | --- |
| `review` | | `{ state, version, changes: [...], edited }`, without the internal cell data |
| `reveal` | `change` | The editor shows the place |
| `decide` | `changes: [{ id, seen }]`, or `all: true` with `version`, `decision: keep` or `discard`, optional `confirmed: true` | `{ state, version, saved? }`, or `{ confirm: { edits, calls, decisions } }` when something else would go away, or `{ changed: true }` when the content is not what the user saw |
| `rewritten` | `key`, optional `error` | Ends a Word quick edit. The host collects its changes for the review |
| `settings` | optional `review: true` or `false` | `{ review }` |

Rules:

- `decide` runs one at a time for each file, together with saves and version changes.
- `decide` without `confirmed` never removes content of the user or a later change.
- `seen` is a checksum of the place, the old, and the new content.
- `version` with `all` is the one of the list that the panel shows. If the list is newer, nothing is decided, and the answer is
  `{ changed: true }`. Thus **Keep all** never accepts a change that the user did not see.
- After the last decision, the answer says `saved: true`, `unchanged: true` (nothing was written), or has the conflict.

## Panel

| Place | Content |
| --- | --- |
| Header | "Review open. Original file: no change", with the count of open changes |
| Title of the list | "3 agent changes" |
| Line, Excel | Sheet and cell, old, new, **Keep**, **Discard**. Formulas as formulas |
| Box at a cell, Excel | Old content, **Keep**, **Discard**, drawn by the editor. The panel does the decision ([editor-review.md](editor-review.md)) |
| Line, Word | Place, deleted text, inserted text, **Keep**, **Discard** |
| Line, batch | Kind in words, **Keep**, **Discard**, and for Word "Word shows no mark for this change" |
| Below | **Discard all**, **Keep all** |
| Switch | "Review agent changes before saving" |
| PowerPoint file | "Agent changes in PowerPoint save directly" (until spec 005) |

Keyboard: up and down move through the lines and show the place; `K` keeps, `D` discards; Tab reaches each button. A line
says its state in words, not only by color.
