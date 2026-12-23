# Research: Review of Agent Changes in Word and Excel

Read on 2026-12-23 in the pinned GenOffice with its five patches. The editor did not run for this. Each finding with
"Read" is an assumption until its proof point confirms it.

## R1: Who owns the review

- **Decision**: The host part. It stores the review, blocks the save, and tells the editor what to do. The panel shows and
  asks. The editor shows the highlight and puts content back.
- **Rationale**: The host part is the only one that writes the original. It runs in tests with no editor. The panel can be
  closed at any time.
- **Alternatives considered**: The panel owns it (lost when it closes). The editor owns it (lost at each new start, and much
  more code in the engine).

## R2: How the host part talks to the editor

- **Read**: `run_docx_tool` and `run_xlsx_tool` pass a tool name and its input to the page of the document, and the page
  sends an answer back. Both pages check the name at one place. The place is there exactly once in the pinned version.
- **Decision**: One own tool name, `dsh_review`, in both editors, with the same actions. See
  [contracts/editor-review.md](contracts/editor-review.md).
- **Rationale**: No new connection, port, or file in the main process of the editor, and the same form for Word and Excel.
- **Safety**: The agent can name any tool in `office_edit`. The host part always refuses `dsh_review` from the agent.
- **Alternatives considered**: Messages through the panel (needs an open panel for each action of the host). A new tool of
  the editor (changes three more files).

## R3: Which changes belong to one agent call

- **Decision**: The host sends `begin` before the call and `end` after it. `end` returns what changed between them.
- **Excel, read**: Each path of an agent change goes through one function, `applyChangePlan`. Its plan has the cells with
  their old state apart from structural changes, formats, and new sheet names. Cells that only calculate again are not in it.
  - Only cells in the plan: one line for each cell.
  - Anything else in the plan: one batch for the call. Its cells still get the highlight, as part of the batch.
- **Word, read**: Each tracked change has an author, a time, and a kind.
  - New marks of `DSH (AI)` since `begin`: one line for each change. A deletion and an insertion next to each other are one
    line with the old and the new text.
  - To find a change with no mark, the editor part rejects the new marks in a copy in memory and compares it with the
    document from before. Different, or "changed" with no new mark: one batch for the call.
- **Rationale**: Nothing depends on a list of tool names. A kind that nobody thought of becomes a batch, as FR-018 asks.
- **Alternatives considered**: A list of tools that are safe (a new tool would pass unseen).

## R4: Exact old content in Excel

- **Read**: The present reader gives the shown text, the raw value, and the formula. It does not give rich text, the cell
  type, or the format. A write removes rich text.
- **Decision**: The editor part takes the full cell data and its format before the change, and gives them to the host as
  data. **Discard** sends them back, and the editor writes them in one step.
- **Cells that cannot be put back alone**, such as a part of an array formula: the full call is a batch.
- **Moved cells**: The editor part moves its marks with inserted and deleted rows and columns. GenOffice has such code for
  hidden cells (`redact-marks-shift.ts`) as an example.

## R5: Discard a batch

- **Decision**: Before each agent call, the host saves the draft and keeps a copy of it, together with the list of changes
  and decisions at that time. **Discard** of a batch puts both back and opens the draft again under a new ID. This is the
  way that version changes use today.
- **Effect**: Everything after the batch goes back too. The panel names it first: later edits of the user, later changes of
  the agent, and later decisions. The state before the Discard goes to the version list.
- **Rationale**: One method for each kind of batch, in both file types, with no engine code.
- **Alternatives considered**: The undo list of the editor (ends with a restart). The restore points of the Word editor (no
  headers, styles, or page setup, and only in memory).

## R6: Did the user edit something?

- **Decision**: After each own action, the host saves the draft and stores its checksum. If the draft later has unsaved
  changes or a different checksum, the user edited it.
- **Use**: The question before a **Discard** (FR-016), and the rule that **Discard all** with no edit writes nothing
  (FR-002). The editor writes a file in its own way, so a comparison with the original alone would always see a difference.

## R7: Sudden stop

- **Decision**: The host writes "a change is starting" with the name of the copy to the disk, then lets the agent change
  the draft, saves the draft, and writes the result. After a stop in between, the next start puts the copy back and says that
  the unfinished change is gone.
- **Edits of the user**: While a review is open, the host saves a changed draft at most every 10 seconds. A sudden stop can
  lose the last 10 seconds.
- **Files**: Each write of the review file is atomic, and only the user can read the folder.

## R8: Decide at the place in the document

- **Decision**: When the user selects a highlighted cell, a small box next to it shows the old content, **Keep**, and **Discard**
  (D-O18). The panel selects the line of this cell too. In Word, the cursor in a change selects its line.
- **Read**: The Excel editor puts its own dropdown for a cell in place with `addFloatDomToRange`, in
  `data-validation-dropdown.tsx`. Its comment says that such a layer follows scroll and zoom. The box uses the same function, so it
  needs no new place in the source of the editor: the own file sets it up together with the marks.
- **Decision**: The box sends the choice to the panel. The panel calls `decide`, as for the list (B-004-3).
- **Decision**: The panel sends the words of the box in its language, so that one more language needs no change of the editor.
- **Decision**: The box never takes the focus on its own. The user can type in the cell, and the box goes away then. The keyboard
  way stays the list, with `K` and `D`.
- **Read**: Word already has its own accept and reject on the Review tab. The user may use them. The host then sees that the
  mark is gone and notes "decided in the editor".
- **Alternatives considered**: Buttons only in the list (rejected by the owner, D-O18).

## R9: Protected Word files

- **Read**: The editor refuses to accept or reject when the protection asks for tracked changes.
- **Decision**: `end` reports this, and the call becomes a batch. **Keep** leaves the marks in the file.

## R10: The agent

- **Decision**: The host refuses these calls in an open review: `office_save`, `accept_changes`, `reject_changes`, and always
  `dsh_review`. No tool changes the switch.
- **Decision**: With the next message, the agent gets one note with places and decisions, for example "Sheet1!C4: discarded".
  It has no value or text, because Principle IV permits no content in this note. The agent can read the file again.
- **Decision**: The rules for the agent say: send cell values and formats in two calls, so that the user can decide on each
  value. If it does not, the call is one batch.

## R11: An editor from an older build

- **Decision**: If the editor does not know `dsh_review`, the plugin refuses agent changes in Word and Excel while the switch
  is on, and says that `npm run setup` is needed. It does not save directly without telling the user.
- **Decision**: `setup` marks the state after the five patches in its working folder. Each run puts the source files back to
  this state and then applies all own changes, so an update never mixes old and new ones. What was built or downloaded
  stays. A folder from before, with no such mark, must be made again; `setup` says so and deletes nothing.

## R12: Time with 1,000 cells

- **Read**: The editor makes single cell changes of at most 2,000 cells for each range action. Larger ones become range
  actions, thus a batch.
- **Decision**: All decisions of one click go to the editor in one message. **Keep all** only removes the marks and saves one
  time.

## Proof points

A small trial in the real editor, before the main work.

| ID | Must be true | If it fails |
| --- | --- | --- |
| E1 | An own tool name reaches both pages and gets an answer | Use messages through the panel |
| E2 | Excel: a cell with a date, a currency, rich text, and a shared formula is the same after **Discard**, also in the saved file | Make such a call a batch |
| E3 | Excel: marks on 1,000 cells show, move with new rows, and are not in the saved file | Mark ranges in place of cells |
| E4 | Word: the copy in memory with all new marks rejected is equal to the document from before, for each block tool | Treat the call as a batch |
| E5 | A draft that opens again under a new ID shows the marks again | Send the marks when the page says that it is ready |
| E6 | The hidden page of the editor can run `check:review` with no panel | Use a browser for the check |
| E7 | Excel: a box from `addFloatDomToRange` stays next to its cell with scroll, zoom, frozen rows, and at the right edge, its buttons work, and it is not in the saved file | Draw the box at one fixed corner of the sheet with the name of the cell. If this fails too, ask the owner again |

## Unknowns

No open question blocks the design. The proof points above decide if the assumptions hold.
