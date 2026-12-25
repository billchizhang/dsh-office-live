# Research: Review of Agent Changes in Word and Excel

Read on 2026-12-23 in the pinned GenOffice with its five patches. Each finding with "Read" is an assumption until its proof
point confirms it. The proof points ran on the same day in the real editor, see [Proof points](#proof-points). Where they
showed something else, the text here is corrected.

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
  - A changed cell with rich text, with the first formula of an array, or with a function that the editor does not know: one
    batch for the call, because the editor cannot put it back exactly (E2).
- **Word, read**: Each tracked change has an author, a time, and a kind.
  - New marks of `DSH (AI)` since `begin`: one line for each change. A deletion and an insertion next to each other are one
    line with the old and the new text.
  - To find a change with no mark, the editor part compares files, not the document on the page. `begin` takes the file that a save would
    write (F0). `end` takes it again (F1), opens it in memory, rejects all new marks there, and takes the file of this (F2). F1 is the same as F0:
    nothing changed. F2 is the same as F0: single changes. In each other case: one batch for the call.
  - The file has all that a save can change: comments, notes, headers, page setup, styles, watermark, pictures, and charts. So
    nothing needs a list of its own. Several of these tools answer `mutated: false` although they changed something, and some
    answer "done" although nothing is in the file. The comparison is right in both cases.
  - A rejection that is right on the page and wrong in the saved file is a batch, for example of a paragraph format (E4). When a
    later editor writes it right, it is a single change, and this part stays as it is. Deleted and moved paragraphs showed this: a batch before
    the repair of R14, and single changes after it.
  - A moved block is one change with two places. The editor keeps the number of the block at both places until the next load of the file, so `end`
    knows a move for sure. It then compares the XML of both places. If they are not the same, the call is a batch, because **Keep** would change the format.
    Tried in the real editor: 22 kinds of moves in a made-up file, and 52 kinds of blocks, each up and down.
  - "The same" is about content and format, not bytes. Word cuts a text into runs, and it notes spelling marks, the ends of pages, and
    the session of each edit. The editor writes a changed paragraph without these notes. With a comparison of bytes, 9 of 17 paragraphs
    as Word writes them were batches. Without these notes, 1 is: the editor moves both ends of a bookmark to the start of
    the paragraph, and this is a real loss. An empty `w:pPr` or `w:rPr`, which a rejection leaves, does not count either.
    The names that the editor changes when it opens a file of Word 2007 or in the Strict format do not count (B-004-28).
  - A file that was XML before and is not after the call: `end` answers with an error, and the host puts its copy back.
  - Times of marks have full seconds only. `begin` waits until the present second is later than the last mark of the agent
    (up to 1 second), so that each call has a time of its own.
- **Rationale**: Nothing depends on a list of tool names. A kind that nobody thought of becomes a batch, as FR-018 asks.
- **Alternatives considered**: A list of tools that are safe (a new tool would pass unseen). A comparison of the document on the page and
  of a list of other parts (the trial; it needs a second check for each part, and it did not see what a save writes wrong).
- **Limits in Word**:
  - A call that changes a text of the agent that is still open is a batch, because the editor changes this text with no new mark.
  - Text that the user types between `begin` and `end` makes the call a batch.
  - The first list of a kind in a document, and the first heading of a level with no style in the document, are a batch. After **Discard**,
    an unused definition of the list or the style would stay in the file.
  - `setFont` on a text with a size, but with no size for complex scripts (`w:szCs`), is a batch, because the editor adds this. Word writes both.
  - A move is a batch when the block has something from the table in R14, or when a table goes to the end of the document (the editor adds an empty
    paragraph after it).
  - A call that changes text in a block whose move is still open is a batch, as for each text of the agent that is still open.

## R4: Exact old content in Excel

- **Read**: The present reader gives the shown text, the raw value, and the formula. It does not give rich text, the cell
  type, or the format. A write removes rich text.
- **Decision**: The editor part takes the full cell data and its format before the change, and gives them to the host as
  data. **Discard** sends them back, and the editor writes them in one step.
- **Cells that cannot be put back alone**, such as a part of an array formula: the full call is a batch.
- **Moved cells**: The editor part moves its marks with inserted and deleted rows and columns. GenOffice has such code for
  hidden cells (`redact-marks-shift.ts`) as an example. They also move with a sort, moved rows, and cut and paste. The formulas in
  the old and the new content move in the same way.
- **Marks and saves**: Each save of the host loads the workbook again in the page under a new internal ID. The marks stay when
  they are kept with the ID of the sheet, the row, and the column, and not with the ID of the workbook.
- **Undo of a move**: The editor part notes its marks before each move, and an undo gives them back, also the mark of a deleted row.
- **Undo after Discard**: **Discard** writes the cells without an entry in the undo list. The list still has the change of the agent, so
  an undo or a redo of the user would bring the new content back. The editor part then puts the old content back again, until the user
  or the agent writes in the cell.
- **Undo of an edit**: An edited mark is not drawn. When an undo brings the content of the agent back, the mark is open again.
- **Large workbooks**: The grid has only a part of the cells, and no formulas. The editor part loads the cells before it reads them, and
  asks the file for formulas. Measured with 72,000 and 720,000 cells.
- **Measured** (2026-12-23, real editor): 59 changes were moved in 14 ways, and each move was also undone. All 59 were right after
  **Discard**, or `gone`, but for the case of `COUNT` below. No wrong cell was changed.

Limits. In each of them the result is safe: a mark is `gone`, so nothing can be decided at a wrong place, and the new content stays as an
edit of the user.

- With moved rows and with cut and paste, only the editor knows what a formula is after the move. A mark is `gone` when its old formula
  points to moved cells (17 to 31 of the 59 changes in the test, where most formulas do this). An undo gives it back.
- A mark is also `gone` when the user pastes moved cells over it, or when a batch of the agent writes over it.
- The notes for the undo end with a new page, and with a batch that changes rows or columns.
- **Discard** gives back the old content of a cell. A format that the user gave to the marked cell in the meantime stays (B-004-27).
- A column that is deleted leaves `=COUNT(#REF!)` in an old formula `=COUNT(B:B)`, as in Excel. The editor itself keeps `B:B` there.

**Fault of the pinned editor, also without the review**: After an undo of a deleted row, the next save writes no result for the formulas in this row,
and an old result for a sum over it, also after a wait of 6 seconds. The formulas are right. Not repaired.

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
- **Measured** (Mac with Apple silicon, real editor and host part): the list 25 ms, a place 17 ms at most. The panel draws 1,000 lines in 55 ms and goes to another
  line in 20 ms at most (`client.js` with React 19 in a hidden window, and not in DeepSeek Harness).
- Directly after a call of the agent, the first list takes 1.2 s, with one cell as with 1,000: the save of the call loads the workbook again. After
  an open of the file, the panel waits 1 second before it asks for the list the first time.

## R13: Formulas that calculate late

- **Read and measured**: After each load, and so after each save of the host, the editor waits about 1 second before it
  calculates (`formula-stream-hold.ts`). An edit in this time is saved with the old results of its formulas. The document then
  does not count as unsaved.
- **Decision**: The editor part waits until the work list of the formula engine is empty (`TriggerCalculationController`: no
  waiting command, no run, and no changed cell left). It asks every 25 ms, for 10 seconds at most. In a workbook with manual
  calculation it does not wait.
- **Use**: All actions of the review that read or write cells wait for it, and the answer says `calculated`. The save at the
  end of a review comes after such an answer.

| How to wait | Edit directly after a save | Edit 2 seconds after a save |
| --- | --- | --- |
| No wait | Old result in the file | Old result in the file |
| Promise of the engine (`onCalculationResultApplied`) | 532 ms, old result in the file | 114 ms, right |
| Work list of the engine | 1,222 to 1,237 ms, right | 137 to 143 ms, right |

- **Limit** (measured 2026-12-24): For about 1.5 seconds after a file opens, the wait sees no work, because the editor starts its first calculation
  later. A call in this time records an old formula with no old result. The list and the box show the formula, so nobody sees it. The results in
  the saved file are right, with and without a change of the agent in this time.
- **When the time is over** (tested with an engine that never ends): the answer comes after 10 seconds with `calculated: false`.
- **Risk**: The work list has private names of the pinned Univer version. The build cannot see it when they are gone. Each action of the
  review then fails with a message, so no agent change runs, and `npm run check:review` shows it.

## Proof points

A trial on a Mac with Apple silicon on 2026-12-23: the pinned editor with a trial of `dsh_review` in both pages, the present
host code, a hidden browser in place of the panel, made-up files, and direct tool calls. There was no model, no DeepSeek
Harness, no Windows, and no Microsoft Office.

| ID | Must be true | If it fails | Result |
| --- | --- | --- | --- |
| E1 | An own tool name reaches both pages and gets an answer | Use messages through the panel | **Yes.** `hello` answers `review: 1` in both. An unknown action is refused. An editor with no review part answers with an error |
| E2 | Excel: a cell with a date, a currency, rich text, and a shared formula is the same after **Discard**, also in the saved file | Make such a call a batch | **Yes, but not for 3 kinds.** 18 cells (date, currency, shared formula, text "007", true, percent, empty with a format, two lines, link, formula) have the same value, type, formula, and format in the XML of the saved file, with and without a save before **Discard**. Not the same, thus a batch: rich text, the first cell of an array formula, and a function that the editor does not know. Control: one cell left out is reported |
| E3 | Excel: marks on 1,000 cells show, move with new rows, and are not in the saved file | Mark ranges in place of cells | **Yes.** `end` 176 ms, `show` 17 ms, **Keep all** 8 ms, **Discard all** 171 ms. A picture takes 16.5 ms while scrolling, with and without marks. The marks move with new and deleted rows and columns. In the saved file, only values are different. Control: a real fill is reported |
| E4 | Word: the file with all new marks rejected is equal to the file from before, for each block tool | Treat the call as a batch | **For 10 of 42 tools and operations, and for one in part, see below** (since the repair of R14)**.** For these, all parts of the test file are the same to the last byte after **Discard**. The others are batches. Controls: 6 faults put into the editor part, each is found by `npm run check:review` |
| E5 | A draft that opens again under a new ID shows the marks again | Send the marks when the page says that it is ready | **Yes.** Excel: `show` works as soon as the page answers; `reveal` must wait until the grid is drawn. Word: the marks come from the file, and **Keep** and **Discard** find them by time, kind, and text |
| E6 | The hidden page of the editor can run `check:review` with no panel | Use a browser for the check | **No.** It opens only blank documents, and it puts a file into the Documents folder of the user. Second choice: the program of the editor also works as a hidden browser, so the check needs no other program |
| E7 | Excel: a box from `addFloatDomToRange` stays next to its cell with scroll, zoom, frozen rows, and at the right edge, its buttons work, and it is not in the saved file | Draw the box at one fixed corner of the sheet with the name of the cell. If this fails too, ask the owner again | **Yes.** 9 to 10 px next to the mark at 60, 100, and 150 percent, after a scroll, in frozen rows, and to the left at the right edge or next to a marked cell. Three presses give one message. Escape, typing, and another cell close it. The saved file has the same parts as before |

### E4: Word tools

| Result | Tools |
| --- | --- |
| Single changes, exact after **Discard** | `insert_content`, `replace_blocks`; in `apply_ops`: `findReplace`, `setMatchedFont`, `insertToc`, `insertField`, `insertTableRow`, `deleteTableRow`, `deleteBlocks`, `moveBlocks` (one change for both places); `setFont` when the text has no size, or a size also for complex scripts |
| Batch: marks that do not lead back | `setFont` on a text with a size that has no size for complex scripts (R3) |
| Batch: right on the page, not in the saved file (a rejected format leaves indents of 0 in the paragraph) | `setParagraphFormat`, `setHeadingLevel`, `setList`, `clearList`, `applyStyle` |
| Batch: no mark | `setImageProperties`, `insertBookmark`, `insertTableColumn`, `deleteTableColumn`, `mergeTableCells`, `splitTableCell`, `setTableCellFormat`, `setTableStyle`, `insert_footnote`, `insert_endnote`, `edit_note`, `delete_note`, the four comment tools, `insert_chart`, `edit_chart`, `set_header_footer`, `set_page_setup`, `insert_section_break`, `define_style`, `set_watermark`, `insert_text_box`, `insert_picture` |
| No change in the test file | `updateFields` |

- A protected file is always a batch (R9).
- Marks of another person stay in each case.
- Equal changes of one call, such as the same word two times, are told apart by their paragraph and their order.
- A save can cut the marks of a batch in another way. **Keep** of a batch therefore finds them by the time of the call.
- **Time** (final part, a Mac with Apple silicon): `begin` 57 ms and `end` 225 ms at most, 57 ms in the middle of 54 cases. With 3,000 paragraphs: `begin`
  86 ms, `end` 808 ms, a save of the editor 609 ms. With 1,500 changes in one call: `end` 3.2 s, after 4.0 s for the tool itself.
- **Faults of the pinned editor, without the review and also in version 0.4.0**: see R14, and:
  - In a file whose first element does not declare the names for drawings (`wp`, `r`), `insert_picture` and `insert_chart` use them all the same. The
    file is not valid then. The review refuses this change. Word declares them.
  - In a file with no section, `set_page_setup` answers "Page setup updated", and a save writes nothing. The review says that nothing changed.

## R14: Tracked deletions and moves of paragraphs damage a Word file

- **Measured** (2026-12-23, macOS, 5 kinds of paragraphs with 11 operations each, and 3 of them with the tools in the real editor): `deleteBlocks` and
  `moveBlocks` are wrong in all 45 cases. `insert_content` and `replace_blocks` are right in all 10.
- **Causes**, all in the source of GenOffice at the pinned commit, not in the five patches:
  1. `ai/ops.ts` writes the whole document again for a move, so each paragraph after the first counts as moved.
  2. `editor/revisions.ts` puts deleted neighbours back in the opposite order. **Reject** then gives the wrong order.
  3. `editor/revisions.ts` writes over the record of a deleted paragraph when the next one has a different format. Nothing is deleted then.
  4. `docx-engine/src/patch.ts` puts a mark around the whole paragraph, with normal text inside a deletion. This is not valid by the
     schema of the format. The newest GenOffice says in a comment that Word does not open such a file. Not tried in Word yet.
  5. `docx-engine/src/patch.ts` loses the start tag of the paragraph when its text has a change already and its mark has a format. The file is
     not XML then, and no program can open it. Two normal calls are enough: change a word, and then delete the paragraph.
  6. `editor/convert.ts` gives the original XML only to the first place of a moved block. The second one is written new from what the editor knows. A
     table then gets borders that it did not have and another width, and a paragraph loses the format of its paragraph mark and each setting that
     the editor does not know. Moved down, this is the new place, so **Accept** loses it. Moved up, **Reject** does.
  7. `editor/revisions.ts` takes the marks of all persons in an inserted or deleted table or row for marks of the same change. A decision on a
     moved table then also accepts or rejects the changes of another person in it. Now it takes only the marks of the same author.
- **Newest GenOffice** (`6f20ab63`, read only): 2 and 5 are repaired, 4 in part, 1, 3, and 7 are not. 6 was not compared.
- **Repair** (approved by the owner on 2026-12-23, built on a branch of its own before this spec): `scripts/word-blocks.patch` and
  `scripts/dsh-block-marks.ts`, which setup applies last. It also corrects old positions in "Accept all" and "Reject all". `npm run check:word` has 112
  made-up cases, and all pass. Not tried in Microsoft Word or on Windows yet.
- **Limits of the repair**: The second place of a move is still written new when the block has something that a file has only one time (a bookmark, a comment, a
  footnote, a content control, a picture, an older change, or the end of a section), or when it was changed after the move. The IDs of Word for paragraphs
  (`w14:paraId`) are left out there. A copy or a paste is written as before.
- **What Keep loses then** (30 kinds of blocks, each moved up and down in the real editor): the text and pictures never. Each case with a loss is a batch, and
  **Discard** of a batch is exact. Each move that is a single change is exact after **Keep** and after **Discard**.

  | Moved block | After **Keep** |
  | --- | --- |
  | With a bookmark, a comment, a note, a picture, or a content control, or inside a control; moved up | The same as before, but see the row on controls in the text |
  | The same, moved down, with no format that the editor does not know | Single, or a batch with no loss. Only the bookmark is lost |
  | The same, moved down, with such a format | The format of the paragraph mark and the settings that the editor does not know are lost. A table gets borders and a new width |
  | A paragraph with only a picture, moved down | The picture stays. Its name and its alternative text are lost |
  | A paragraph with a content control in its text, up or down | The control is lost, and its text stays |
  | The last paragraph of a section, moved down | The end of the section is lost, and with it the page setup of this section |
  | With a change of another person | The mark stays. For the format, see the row on such a format; for a table, also when it moves up |
- **Not repaired**: While a move is open, the editor writes the comments and the footnotes of the block at both places, with the same ID. After a decision, they
  are there one time.
- **Effect on the review**: `deleteBlocks` and `moveBlocks` give single changes.

## Unknowns

No decision is open. The proof points above decide if the assumptions hold.
