# Contract: Host Part and Editor

One own tool name, `dsh_review`, through `run_docx_tool` and `run_xlsx_tool`. The input has `action`. Only the host part
sends it. Each answer has `mutated: false`, so that the editor does not take it for an edit of the agent.

## Actions

| Action | Input | Answer |
| --- | --- | --- |
| `hello` | | `{ review: 1 }`. Any other answer, or an error, means that the editor is too old |
| `begin` | | `{ ready: true }`. The editor notes the state from before. In Word it can take 1 second (R3) |
| `end` | | `{ changes, kinds, single }`. `single: false` means that the call is a batch. No changes and no kinds: nothing changed. Word also has `since` and `until`, the times of the call, and answers with an error when the change would damage the file: the host puts its copy back |
| `cancel` | | Ends `begin` with no result, for example after a failed edit |
| `show` | `changes` | From now on, these are the open changes, with the IDs of the host. After each `end`, and after each new page, also in Word. Excel draws exactly these marks and needs the full changes with `old`, `new`, and `data`. Word has its own marks in the text, so the editor only remembers the changes. A change of a batch has `batch: true`, in Word with `since` and `until` |
| `list` | | The present place and content of each change that `show` got. See "The list in Excel" and "The list in Word" |
| `draft` | `edits` | Only Excel, while the user works: a copy of the workbook with all edits and the list that belongs to it, without a new load of the page. See "The draft in Excel" |
| `reveal` | `id` | Shows and selects the place. In Excel, it waits until a new page has drawn the grid. `gone: true` when the place is not there any more |
| `keep` | `changes` | Excel: removes the marks. Word: accepts the changes. Answer: `{ done }` |
| `discard` | `changes` | Excel: writes the old cells. Word: rejects the changes. A change of a batch is refused, because the host puts its copy back. Answer: `{ done }` |

A change is `{ sheet, cell, old, new, data }` in Excel, and the old cell is in `data`. `old` and `new` have `text`, `formula` when there is one,
and `value` when the text shows the value in another way, such as "$2,001.00" for 2001. A batch with new or deleted rows or columns gives only
the place and `new`. In
Word it is `{ block, old, new, mark }`, and `mark` has the time and the kinds of the marks. A moved block has `moved: true` and `from` too
(see "A move in Word"). The host adds `id`. For a batch in Word, `keep` gets
`{ id, batch: true, since, until }`. In a protected file it leaves the marks and answers `done: true`.

Rules:

- `keep` and `discard` work on all given changes or on none. If one is not as the host describes it, nothing changes, and
  the answer has the present list in `changes`.
- An action of the host does not count as an edit of the user.
- A new page answers before it has the workbook. In Excel, all actions but `hello` wait for it, for 30 seconds at most.
- In Excel, a call that the editor refused before its first step names no kind and leaves the cells of the user as they are.
- In Excel, an action that also changes rows, sheets, or other objects is a batch with these kinds. It does not name `rich` and `formula` for its cells.
- The host does not trust `mutated` of the call between `begin` and `end`: some tools say `false` and changed something.
- **Formulas**: all actions that read or write cells wait until the editor has calculated, for 10 seconds at most, and answer
  `calculated: true` or `false` (R13). The host saves at the end of a review only after such an answer.
- In Word, only marks of `DSH (AI)` from a call of the review are ever touched. Marks of other persons, and marks of the agent from before
  `begin`, are no change and stay, also when their time is in the future.
- In Word, `end` compares the file that a save would write now with the file from before `begin`, and then the same file with all new marks
  rejected. The first pair is equal: nothing changed, whatever the tool said. The second pair is equal: single changes. In each other case the call is a batch,
  so a change with no mark is always reported (R3). The names of the tools have no part in this.
- In Word, all actions but `hello` and `cancel` wait until a long document is completely there. So `gone` never means "not loaded yet".
- In Word, the host saves directly after `end` and after each decision, because `end` checked the saved file.
- In Excel, the old content has the value with its type, the formula, rich text, and the format as data, with no reference
  that is valid only in one run. A cell that the editor cannot put back exactly gives the kind `rich` or `formula`, so its call is
  a batch: rich text, the first cell of an array formula, and a function that the editor does not know.
- In Excel, a call that changes the format of a cell is a batch. So **Discard** of a single change writes no format, and a format that the user
  gave to the cell in the meantime stays.
- The kinds of a batch in Word come from the parts of the file that are different: `page`, `header`, `watermark`, `style`, `comment`, `footnote`,
  `endnote`, `paragraph` for the format of a paragraph, `protected` for a protected file, and `other` for the rest.

## The list in Excel

| Entry | Meaning |
| --- | --- |
| `{ id, sheet, cell, old, new, data }` | An open change. The place and the formulas of `old` and `new` move with rows and columns, so the host takes them over |
| The same with `edited: true` | The cell has another content than the agent wrote. An undo of the user can open it again |
| `{ id, gone: true }` | Nothing can be decided at the cell: its row or column is deleted, moved cells or a batch of the agent went over it, or its old formula points to moved cells (R4). An undo of the user can bring it back |
| `{ id, sheet, cell, batch: true }` | A change of a batch. It has a mark and no box |

- Two contents are equal when the formula is equal, or, with no formula, when `value`, or else `text`, is equal. "00123" and 123 are equal,
  because the editor shows such a text as a number until the next save. A new result, or only a new format, is not an edit.
- When the user undoes and redoes after **Discard**, the old content stays (R4).

## The draft in Excel

A save of Excel loads the workbook again, and a user who types loses letters (B-004-17). So the host uses the crash copy of the editor.

| Answer | Meaning |
| --- | --- |
| `{ done: true, edits, changes }` | The crash copy is written, and `changes` is the list (as in `list`) at exactly that moment. `edits` is a number that grows with each edit |
| `{ done: true, edits, same: true }` | No edit came after the `edits` of the input. Nothing was written |
| `{ done: false }` | A cell is open, or the editor saves. The host tries again soon |
| `{ done: false, failed: true, edits }` | The editor could not write the copy, for example of a new row together with a new name. When no edit came until the next try, the host saves the draft one time in the normal way |

- The timer of the editor for the crash copy makes the copy, with all its conditions, so an open cell is never closed.
- If the user edits before the list is read, both are made again.
- While the host asks for the drafts, the timer makes no copy of its own, so the file stays the one of the answer.
- The host copies the file into the folder of the review at once. A normal save of the editor removes the crash copy.
- The copy is `sheets-autosave/<first 16 characters of the SHA-1 of the path>.xlsx` in the profile of the editor. Setup stops when the source of
  the editor has another name.

## The list in Word

| Entry | Meaning |
| --- | --- |
| `{ id, block, old, new, mark }` | An open change. `block` can move, so the host takes it over |
| The same with `edited: true` | The user typed in the text of the agent. `old` and `new` have the present text. A decision needs this text, not the one from before |
| `{ id, block, from, moved: true, old, new, mark }` | A moved paragraph or table, see "A move in Word" |
| `{ id, gone: true }` | The marks are gone: the user decided with the buttons of Word, or deleted the text. An undo of the user can bring them back |
| `{ id, batch: true }` | A batch |

- The answer has `composing: true` while an input method has an open word. The host then saves the draft a little later.
- One change is a deletion with the insertion next to it, or one paragraph with its end. Blocks next to each other that have a mark as a whole,
  such as a table, are one change.
- `old` and `new` are texts. A picture, a chart, a note, and other content that is no text is the sign U+FFFC. A new row can have only line ends.
  When only the format changed, both sides are equal. `mark.kinds` says what it is: `del`, `ins`, `blockDel`, `blockIns`, `rowDel`, `rowIns`, `rPrChange`,
  `pPrChange`, `paraMarkDel`, `paraMarkIns`, and the other kinds of the editor.
- `mark.parts` is there when the user cut a change into several ones, for example with Enter in it. They stay one change.
- Equal changes of one call can change their IDs when the text around them moves. The list then has the right place for each ID.
- After a decision, the decided changes are not in the list any more, with no new `show`. The undo list starts new. If not, an undo could bring back a mark that nobody decides any more.

## A move in Word

A moved block has two places in the document: a deleted one and a new one. They are one change, because a user who keeps one and
discards the other loses the text or has it two times.

| Field | Meaning |
| --- | --- |
| `moved: true` | Only here |
| `block`, `from` | The new place and the old place. Both count in the document with both places in it |
| `old`, `new` | The same text, so the panel shows it one time |

- Neighbours that move together are one change. Other blocks of the same call are changes of their own.
- `keep` and `discard` decide both places together. `reveal` goes to the new place. `dsh:review-focus` comes from both.
- **The user types in one place**: `edited: true`, still `moved: true`, and `old` and `new` have the present texts.
- **The user decides one place with a button of Word**: the other place stays as an open change with `edited: true`, with no `moved` and no
  `from`. A decision then has the plain meaning of what is left, and the panel shows it as inserted or as deleted text:

| Button of Word | What `list` has | After **Keep** | After **Discard** |
| --- | --- | --- | --- |
| Accept at the old place | `old: ""`, `new` | The text is at the new place | The text is gone |
| Reject at the old place | `old: ""`, `new` | The text is there two times | The text is at the old place |
| Accept at the new place | `old`, `new: ""` | The text is at the new place | The text is there two times |
| Reject at the new place | `old`, `new: ""` | The text is gone | The text is at the old place |

- `end` knows a move from the number that the editor gives each block of the file, and not from equal texts. The call is a batch when the places cannot
  be matched for sure: the same call also changes the block, the format of the two places is not the same in the file (R14 has these blocks, and what **Keep** loses), or another moved, new,
  or deleted block of the call has the same text and `list` could take one for the other.
- Two moved blocks with the same text and the same format are single changes. It does not matter which one is which.
- A deletion and an insertion of the same text with other tools are two changes, as the agent made them.

## Messages from the editor to the panel

| Message | When |
| --- | --- |
| `dsh:review-changed` | The user edited a marked place, moved it, or decided with the buttons of Word. In Word, also after an undo of this |
| `dsh:review-focus` with `id` | The user selected a marked place |
| `dsh:review-decide` with `id` and `decision` (`keep` or `discard`) | Excel: the user pressed a button of the box at the cell |

They have no content of the document. The panel checks origin and source as for all messages, and asks the host for the
list.

The panel answers `dsh:review-decide` with `decide` of [host-api.md](host-api.md), with the `seen` of its own list. An ID that is not
in the list, or another `decision`, does nothing. The editor changes no cell and no mark before the host part tells it.

## Message from the panel to the editor

| Message | When |
| --- | --- |
| `dsh:review-texts` with `was`, `empty`, `keep`, `discard` | The editor says `genoffice:ready`, and after a change of the language |

The editor accepts it only from its parent window and the fixed origin, as it does for `genoffice:ai-busy`. The texts are shown as
text, never as markup, and each one has 40 characters at most.

## Box at a cell in Excel (D-O18)

- It shows when exactly one marked cell is selected: "Was 6,500", **Keep**, **Discard**. An empty old cell shows the text `empty`.
  An old content of more than 40 characters is cut with "…"; the list has all of it.
- It is to the right of the cell, and else to the left, below, or above it. It is always completely in the visible part of the grid, so in a narrow
  panel it can be narrower. It covers the cell or another marked cell only when there is no other place. When the cell is out of view, the box is not there.
- The editor is at least 720 pixels wide, and a narrow panel shows only a part of it. The box and `reveal` count only the part that the user sees.
- It goes away with Escape, when the user types in the cell, when another cell is selected, and after the decision.
- After a press, both buttons wait for the answer, so that a second press does nothing. The next action of the host ends the wait,
  also when the decision was refused.
- A cell that is a part of a batch has no box, because the batch is decided in the list.
- It is not in the workbook, not in a print, and not in the undo list.

## Marks in Excel

A light fill, a line around the cell, and a small triangle in a corner, so that color is not the only sign. The editor draws
them on top, as it does for the range that the agent works on. They are not in the workbook, not in a print, and not in the
undo list.

## Places in the editor source

| File | Place |
| --- | --- |
| `apps/docs/src/renderer/mcp-bridge.ts` | Before a command goes to the tools of the agent. Only here, the state for a save is at hand. The own file listens for edits and the selection itself, so one place is enough |
| `apps/sheets/src/renderer/mcp-agent-commands.ts` | Before the check of the tool name |
| `apps/sheets/src/renderer/op-executor.ts` | Before and after a plan is applied |
| `apps/sheets/src/renderer/App.tsx` | Where the mark for the range of the agent is set up. The own file listens for edits of the user itself, so one place is enough |

The build stops when one of these places is missing or there more than once. Each changed file gets a line that says that
the fork changed it.
