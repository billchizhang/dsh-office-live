# Contract: Host Part and Panel

Same address, checks, and size limit as today: `POST /dsh-office-live/api`. All actions need the conversation, and all but
`settings` need the ID of the open document.

## Changed answers

| Action | New |
| --- | --- |
| `open` | `review: { state, open, version }`, as in `status`; a review from before continues; `elsewhere: { session, count }` when another conversation has one for this file; `recovered: true` when an unfinished agent change was removed; `aside: true` when edits of the page went to the version list, because their places were not known. A file with a review opens also when its original was moved or deleted. With `endReview: true`, a review that answers `review.broken` or `review.newer` ends: its draft goes to the version list, the original opens, and `draft` says if there was a readable draft. A review that works stays, also with `endReview` |
| `status` | `review: { state, open, version }`. `state` is `none`, `open`, or `decided`, `open` is the count of open changes, and `version` grows with each change of the list. `version` is not on the disk and starts again with each `open`. `missing: true` when the original was moved or deleted |
| `save`, `sync` | In an open review: `{ held: true }`. The draft is saved, and the original is not touched. `sync` comes after a save of the page and does not save the draft again. In the state `decided`: as before, and the review ends |
| `copy` | Works in an open review. The copy has all open changes, and the panel says so before |
| `keep` | Refused in an open review with `review.unfinished` |
| All that write the original | With no original: `file.missing`, and the draft stays. `copy` works |
| `restore`, `reload` | In an open review they need `endReview: true`, which the panel sends after a question. Without it: `review.unfinished`. With no conflict, `reload` needs no `expected` |
| `refresh` | With a review, also a decided one: `{ skipped: true }`, and nothing happens |
| `quick` | Excel: `held: true` when the change waits for the review |
| `polish` | New input `key`: the one of the selection. The answer has `waits: true` when the change goes through the review. Then the page applies the text, and the panel sends `rewritten`. Without `waits`, the panel saves as before |

## New actions

| Action | Input | Answer |
| --- | --- | --- |
| `review` | | `{ state, open, version, changes: [{ id, call, state, seen, ... }], edited }`, without the internal cell data and marks. A batch has `batch: true`, `kinds`, `count` (cells, or marks in Word), and `earlier` (the number of older changes that are now a part of it). A line of Word has `edited: true` when the user typed in it, and `moved` with `from` for a moved paragraph |
| `reveal` | `change`: the ID | `{ shown: true }`, `{ shown: false }` for a batch with no place, or `{ state, open, version, changed: true }` when the change is not there any more |
| `decide` | `changes: [{ id, seen }]`, or `all: true` with `version`, `decision: keep` or `discard`, optional `confirmed` | `{ state, open, version }`; `confirm: { edits, changes, decisions }` or `confirm: { texts }` in it when something else would go away; `changed: true` in it when the content is not what the user saw; or `{ reopen: true, rest: [{ id, seen }] }` after a **Discard** with a batch |
| `rewritten` | `key`, and `error: true` when the page did not apply the text | Ends a Word quick edit, and answers as a change of the agent: `{ saved: false, review: { open, batch } }`. `polish.late` when no quick edit with this key waits |
| `settings` | optional `review: true` or `false` | `{ review }` |

Rules:

- `decide` runs one at a time for each file, together with saves and version changes.
- **Discard** of a batch goes back to the copy from before it. `confirm` says what else goes away: `edits` (the user edited after it), `changes`
  (number of later agent changes), and `decisions` (number of decisions to keep a change that are then open again). Nothing happens before the panel sends
  exactly this object as `confirmed`. If something else came in the meantime, the answer is a new `confirm`.
- The present draft goes to the version list first. Then the panel opens the file again, and sends `decide` with `discard` for the lines of
  `rest`: the other lines of the same **Discard all**, and lines that were discarded before.
- **Discard** in Word of a change in which the user typed: `confirm: { texts }` has the number of such changes. After the consent, the draft goes to
  the version list first. **Keep** needs no question.
- Between `polish` and `rewritten`, the step of the review is open, so no other change and no save can come between. With no `rewritten` after
  10 seconds, it counts as a call that stopped: the draft from before it opens again.
- `review.loading`: the page of Word does not have all shown changes yet. Nothing is decided, and the next try comes soon.
- `seen` is a checksum of the place, the old, and the new content. For a formula it has the formula and not the result, and for a
  value it has the value and not the shown text, because both can change with no edit of the cell.
- `version` with `all` is the one of the list that the panel shows. If the list is newer, nothing is decided, and the answer is
  `{ changed: true }`. Thus **Keep all** never accepts a change that the user did not see.
- After the last decision, the answer also has `saved: true`, `unchanged: true` (nothing was written), or `conflict: true`. The state
  stays `decided` after a conflict or a failed save, and `save` or `keep` tries again.
- After `unchanged`, and after a call or a decision that failed in the middle, `status` answers `{ reopen: true }`, and the panel opens
  the file again, as after a version change. The new document starts from the last complete state on the disk.
- When the page closed after the user edited, and the host did not get the places of the changes, the answer is `document.reloaded`. The file of the page goes to the
  version list, and the review opens again with its last draft and the lines that belong to it (`aside`).
- When the copy from before a batch cannot be read, the answer is `review.copy`, and nothing changes.
- `review.broken` and `review.newer` have the button "Open the original file" in the panel. It asks first, and then sends `open` with
  `endReview: true`. When the draft cannot go to the version list, or the original is not there, the review stays.
- `settings` refuses all but `true` and `false` with `request.action`. Without `review`, it only answers and writes nothing.
- At a normal quit of the app, the host part saves the drafts of all open reviews before it stops the editor, for at most 4 seconds.
- A save after the review waits for the calculation. When the editor is not ready in time, the answer is `review.calculating`.

## Panel

| Place | Content |
| --- | --- |
| Header | "Review open. Original file: no change", with the count of open changes |
| Title of the list | "3 agent changes" |
| Line, Excel | Sheet and cell, old, new, **Keep**, **Discard**. Formulas as formulas |
| Box at a cell, Excel | Old content, **Keep**, **Discard**, drawn by the editor. The panel does the decision ([editor-review.md](editor-review.md)) |
| Line, Word | Place, deleted text, inserted text, **Keep**, **Discard**. A moved paragraph has both places and its text one time, a new format has the text one time. A picture or another object is "[picture or object]". A line says when the user typed in it |
| Line, batch | Kind in words, **Keep**, **Discard**, the number of cells (Excel), and for Word if it shows a mark for all, some, or none of the change |
| Question before a **Discard** | Only when `confirm` came: what else goes away, and that the present content is kept under "Versions" |
| After an opening | One notice for `recovered`, `aside`, and `elsewhere`, with the title of the other conversation when the app has it |
| Original moved or deleted | "Your draft is safe", with **Save a copy** |
| Below | **Discard all**, **Keep all** |
| Switch, below the editor | "Review agent changes before saving". It has the present value when the tab comes to the front |
| PowerPoint file | "Agent changes in PowerPoint save directly" (until spec 005) |

Keyboard: up and down move through the lines and show the place; `K` keeps, `D` discards; Tab reaches each button. A line
says its state in words, not only by color. A key that stays down decides only one line. A decided line stays in the list
until the review ends. A long text shows 3 lines and is complete in the `title`.
