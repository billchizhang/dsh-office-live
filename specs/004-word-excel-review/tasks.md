# Tasks: Review of Agent Changes in Word and Excel

**Input**: Design documents from `/specs/004-word-excel-review/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md). Specs 001 to 003 are merged.

**Tests**: Included. SC-001 to SC-006 ask for a test of each rule for Word and for Excel.

**Organization**: One phase for each user story. The host part comes before the editor part, because its rules can be tested with a
stand-in for the editor.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: Each new text is in `host/texts/en.js`, `host/texts/zh.js`, or both blocks of `client.js`. Texts for the
agent are in English. No code comes from the other plugins that the plan compares (FR-031). Each changed file of the first author
and each changed file of the editor has the line about the change (FR-030). All documents are made up.

---

## Phase 1: Setup

- [X] T001 In the repository root, create the branch `004-word-excel-review` from `main` after spec 003 is merged, run `npm test`, and check that a built editor is in `.local/gen` with `npm run check`. **Done** 2026-12-24, as in T001 of spec 003
- [X] T002 Create `scripts/review-check.mjs` and the command `check:review` in `package.json`. It makes a workbook and a Word file with made-up content (a date, a currency, rich text, a shared formula, a tracked change of another person), opens them in the editor with a test profile, and ends with a list of results. It has no check yet

---

## Phase 2: Foundational

**Purpose**: Proof that the design works in the real editor, and the parts that all stories need

- [X] T003 In a copy of `.local/gen` outside the repository, make a trial of the own tool name `dsh_review` in both editors and answer the proof points E1 to E7 of [research.md](research.md). Write each result into [research.md](research.md). If one fails, use its second choice and correct the contracts before T004
- [X] T004 In `scripts/setup.mjs`, mark the state after the five patches, put the source files back to it on each run, apply all own changes, and stop with a message for a folder with no mark (R11 in [research.md](research.md)). In `scripts/engine-files.mjs`, report an editor with no review part as old
- [X] T005 [P] Write a stand-in for the editor in `test/review-editor.js` that answers the actions of [contracts/editor-review.md](contracts/editor-review.md) for `docs` and `sheets`, changes a draft file, and can fail at each step
- [X] T006 [P] Create `host/review.js` with the review file and its states as in [data-model.md](data-model.md): open, load, write in one step, `format` 1, a folder that only the user can read, and the copies `before-<number>` (FR-026)
- [X] T007 Create `test/review.test.js` with the table of the rules at its top (SC-002) and tests for T006: a new review, a loaded one, a higher `format`, and a stop during a write (depends on T005, T006)

**Checkpoint**: The design is proven, and the review can be stored.

---

## Phase 3: User Story 1 - The original file waits for the user (Priority: P1) 🎯 MVP

**Goal**: No path writes the original while a review is open.

**Independent Test**: Let the agent change a file, then save, wait for the automatic save, send a message, and close the panel. The
original has the same bytes.

- [X] T008 [US1] In `test/review.test.js`, add a test for Word and one for Excel for each path in part 1 of [quickstart.md](quickstart.md) that compares the bytes of the original before and after (FR-001, SC-001). Run them and see them fail
- [X] T009 [US1] In `host/files.js`, let `save` in all modes except `copy`, `edit`, and the save before a turn ask `host/review.js` first: with an open review they save only the draft and return `held`. "Keep my version" is refused. A version change and a load from the disk need `endReview` and put the draft into the history first (FR-001, FR-004) (depends on T006, T008)
- [X] T010 [US1] In `host/review.js`, finish the review: with something kept or edited, use the present comparison, history, and rename of `host/files.js` one time; with all discarded and no edit of the user, put the draft back to the start and write nothing (FR-002, FR-003, SC-003). A failed save keeps the state "decided"
- [X] T011 [US1] In `host/tools.js`, send each agent change of a Word or Excel file through the review: `begin` before it, `end` after it, and the answer that the change waits for the user (FR-019). Refuse a change when the editor has no review part (B-004-4). Until T029, put the copy from before the call back when the call is not a set of single changes, and say so in the answer. Add tests with the stand-in to `test/review.test.js` and see them fail first (depends on T005, T010)
- [X] T012 [US1] In `host/index.js`, add `review` to the answers of `open` and `status`, `held` to `save` and `sync`, and the refusals of [contracts/host-api.md](contracts/host-api.md)
- [X] T013 [US1] In `client.js`, show "Review open. Original file: no change" with the count of open changes, say after a save that the file waits, say before a copy that it has the open changes, and say at a close that the review stays (FR-004, FR-005)

**Checkpoint**: The original is safe with the stand-in for the editor.

---

## Phase 4: User Story 2 - Decide on each changed cell in Excel (Priority: P1)

**Goal**: Highlight, list, **Keep**, and **Discard** for each cell.

**Independent Test**: Change `C2:C4` with one formula, keep two, and discard one.

- [X] T014 [US2] Write `scripts/dsh-review-sheets.tsx` with the actions of [contracts/editor-review.md](contracts/editor-review.md): the full old cell data with its format, marks that move with rows and columns, `keep` and `discard` for all given changes or for none, and the two messages to the panel (FR-007, FR-014). A cell that only calculates again has no mark (FR-009). Marks are not in the workbook (FR-011)
- [X] T015 [US2] In `scripts/desktop-engine.mjs`, copy the file into the Excel editor and connect it at the 3 places of [plan.md](plan.md). Stop when a place is missing or there more than once. Add tests with short examples of the places to `test/desktop.test.js` (depends on T004, T014)
- [X] T016 [US2] In `scripts/dsh-review-sheets.tsx`, add the box at a selected marked cell with the rules of "Box at a cell" in [contracts/editor-review.md](contracts/editor-review.md): `addFloatDomToRange` of the editor, the texts from the panel, and the message `dsh:review-decide`. It changes no cell on its own (FR-013, D-O18) (depends on T015)
- [X] T017 [P] [US2] In `host/review.js`, add the changes of Excel: one line for each cell, the first old content stays after a second change, a new content that is equal to the old one removes the line, and an edit of the user closes it. Add tests to `test/review.test.js`
- [X] T018 [US2] In `host/review.js` and `host/index.js`, add `review`, `reveal`, and `decide` with `seen`, one at a time for each file, as in [contracts/host-api.md](contracts/host-api.md) (FR-010, FR-013). `all` needs the `version` of the list that the user sees. Add a test: a change that arrives after this version stays open (depends on T017)
- [X] T019 [US2] In `client.js`, add the list with the title, the lines of Excel with formulas as formulas, **Keep**, **Discard**, **Keep all**, and **Discard all**, the keys of [contracts/host-api.md](contracts/host-api.md), and the selection of a line from a highlighted cell (FR-006, FR-010, FR-012, FR-013). Send `dsh:review-texts`, and do the decision for `dsh:review-decide` as for a line of the list. Add tests to `test/review-panel.test.js`: the state of the list, a decision from the box, an unknown ID, and a message from a foreign source or origin that does nothing (depends on T016, T018)
- [X] T020 [US2] In `host/quick.js`, send quick edits of cells through the review (FR-022), with tests in `test/review.test.js`
- [X] T021 [US2] Add the checks for Excel to `scripts/review-check.mjs`: old content and format after **Discard** in the editor and in the saved file, no highlight in the saved file, marks after new rows, the box next to its cell after a scroll and a zoom and not in the saved file, and with 1,000 cells the times of SC-008: the list opens and goes to another line in 1 second or less, and **Keep all** ends in 10 seconds or less. Build with `npm run setup` and run it (depends on T016, T018)

**Checkpoint**: Excel works with the real editor for single cells.

---

## Phase 5: User Story 3 - Decide on each change in Word (Priority: P1)

**Goal**: The same list and buttons for tracked changes.

**Independent Test**: A document with a mark of another person: two changes of the agent, keep one, discard one.

- [X] T022 [US3] Write `scripts/dsh-review-docs.ts` with the same actions: new marks of `DSH (AI)` since `begin`, one line for a deletion next to an insertion, the comparison that finds a change with no mark, and `keep` and `discard` only for marks of the review (FR-008, FR-014, FR-017)
- [X] T023 [US3] In `scripts/desktop-engine.mjs`, connect it at the place in [plan.md](plan.md), with tests in `test/desktop.test.js` (depends on T022)
- [X] T024 [P] [US3] In `host/review.js`, add the changes of Word: old marks of the agent are never a change, a decision with the buttons of Word gives "edited", and text of the user inside a change asks before **Discard** (FR-016). Add tests to `test/review.test.js`
- [X] T025 [US3] In `client.js`, add the lines of Word with the deleted and the inserted text, and the selection of a line from the cursor. Add tests to `test/review-panel.test.js` (depends on T019)
- [X] T026 [US3] In `host/index.js` and `client.js`, add `rewritten`, so that quick edits of Word go through the review (FR-022)
- [X] T027 [US3] Add the checks for Word to `scripts/review-check.mjs`: **Keep** gives normal text, **Discard** gives the old text and format, and marks of other persons stay. Build and run it (depends on T023, T024)

**Checkpoint**: Word and Excel have the same list for single changes.

---

## Phase 6: User Story 4 - Decide on large changes as one batch (Priority: P2)

**Goal**: Each change with no single old value is one entry, and **Discard** is exact.

**Independent Test**: Sort a table, insert two rows, and change the margins in Word. Discard each one.

- [X] T028 [US4] In `test/review.test.js`, add tests for batches: a sort, rows, a format, page setup, a style, a header, a chart, a protected Word file, an unknown kind, and a call that has cells and formats together. Run them and see them fail (FR-015, FR-018)
- [X] T029 [US4] In `host/review.js`, add batches: the copy before each call, the kinds of [data-model.md](data-model.md), **Discard** by the copy with a new ID as in a version change, and the question that names later edits, changes, and decisions. The removed state goes to the history first (FR-015, FR-016) (depends on T028)
- [X] T030 [US4] In `client.js`, add the entry for a batch with its kind in words, the note that Word shows no mark, and the question before **Discard**. Add tests to `test/review-panel.test.js` (depends on T029)
- [X] T031 [US4] Add one check for each kind of batch to `scripts/review-check.mjs`, for the state in the editor and in the file, and run it (depends on T021, T027, T029)

---

## Phase 7: User Story 5 - Continue the review after a restart (Priority: P2)

**Goal**: Nothing of a review is lost.

**Independent Test**: Decide one of three changes, stop the app by force, start it, and open the file.

- [X] T032 [US5] In `test/review.test.js`, add tests: a stop at each step of a change (R7 in [research.md](research.md)), a restart with earlier decisions and edits of the user, a changed original, a moved or deleted original, and a different conversation. Run them and see them fail (FR-024, FR-025, SC-005)
- [X] T033 [US5] In `host/files.js` and `host/review.js`, load an open review in `open`, put an unfinished change back, save a changed draft at most every 10 seconds, and return `elsewhere` and `recovered` (FR-024) (depends on T032)
- [X] T034 [US5] In `client.js`, show the review again after an open, the notice for a different conversation, and the conflict with its choices. Send `show` to the editor through `host/review.js` when the page is ready (proof point E5) (depends on T033)

---

## Phase 8: User Story 6 - The agent knows the result and cannot decide (Priority: P2)

**Goal**: True answers for the agent, and refusals in the plugin.

**Independent Test**: Ask the agent to accept and save its own changes in an open review.

- [X] T035 [US6] In `test/review.test.js`, add a test for each refusal of [contracts/agent-tools.md](contracts/agent-tools.md), also for a name inside an action, and check that the draft, the review, and the original stay. Run them and see them fail (FR-020, SC-006)
- [X] T036 [US6] In `host/tools.js`, refuse the calls of [contracts/agent-tools.md](contracts/agent-tools.md) in an open review, and read the draft with the open changes (FR-020, FR-023) (depends on T011, T035)
- [X] T037 [US6] In `host/strategy.js`, skip the save for a file with an open review, add the note with places and decisions one time (FR-021), and add the rules for the agent, with "values and formats in two calls" (R10 in [research.md](research.md))

---

## Phase 9: User Story 7 - Turn the review off (Priority: P3)

**Goal**: One switch, on by default.

**Independent Test**: Turn it off, see a direct save, turn it on again, and see a review.

- [X] T038 [US7] In `host/review.js` and `host/index.js`, add `settings.json` and the action `settings`: on when the file or field is missing, an open review stays, and no tool of the agent reaches it (FR-020, FR-027). Add tests to `test/review.test.js`
- [X] T039 [US7] In `client.js`, add the switch "Review agent changes before saving" and, in a PowerPoint file, the notice "Agent changes in PowerPoint save directly" (depends on T038)

---

## Phase 10: Polish and Proof

- [x] T040 [P] In `README.md` and `README.zh.md`, describe the review, the switch, the rules for batches, and when the original changes. Name the limits: PowerPoint, changes by a command, changes through the open tool port, stored reviews without encryption with their place, and the last 10 seconds of edits by hand after a sudden stop (FR-028, FR-029). Correct the block of spec 001 that says that the review is planned, and add `reviews/` and `settings.json` to the table of stored data in `docs/INSTALL.md` and `docs/INSTALL.zh.md`
- [x] T041 [P] In `NOTICE`, name the change of the editor next to the five patches, with the changed editor files (FR-030)
- [x] T042 [P] Correct `CLAUDE.md` and `CONTRIBUTING.md`: `host/review.js`, the two editor files, `npm run check:review`, and the `reviews/` folder. Remove the line of step 4 from "Known Gaps" in `.specify/memory/constitution.md` and set its next patch version (FR-032)
- [X] T043 Run `npm test`, `npm run check:licence`, `npm run check`, and `npm run check:review` on the Mac in the repository root, and compare the table at the top of `test/review.test.js` with the requirements FR-001 to FR-027 of [spec.md](spec.md) (SC-002) — done on 2026-12-24 with macOS 27.2.1 on Apple silicon: all tests on Node.js 24.22.3 and 22.19.0, the licence check, `npm run check`, and 55 rules in the real editor. Again after the last repairs of this day: 401 of 401 tests and 57 of 57 rules. Each of FR-001 to FR-027 is in the table
- [X] T044 (owner) Ask the owner for permission to use their model account, and do part 3 of [quickstart.md](quickstart.md) in DeepSeek Harness. **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon) with the real model DeepSeek-V4.1-Flash: all ten steps are correct. The faults that these steps showed are repaired and tested, see B-004-29 to B-004-33 in [decisions.md](decisions.md)
- [X] T045 Open the files after **Keep all** in Microsoft Office as in part 4 of [quickstart.md](quickstart.md) (SC-004). **Done** 2026-12-24 with Microsoft Word and Excel 16.118 for Mac: the files after **Keep all** and after single decisions open with no repair message, no highlight, and no open mark of `DSH (AI)`. The tracked change of another person stays
- [X] T046 In a scratch copy of the repository, break each rule in the table at the top of `test/review.test.js` one time and see its test fail, for Word and for Excel, and also the check of the source of `dsh:review-decide` in `test/review-panel.test.js`. Note each result (constitution, Principle VIII) — done on 2026-12-24. 45 breaks in the host part and the panel, and 6 in the editor part with a new build for each pair. 48 were found at once, and 3 were not. One break of the quit was too weak, and the test now also checks that the quit does not wait. The missing check of the author in Word got a new check in its rule. The break of the format in Excel led to B-004-27 and a new rule
- [X] T047 (owner) Ask the owner for permission to commit and to push the branch. Then run the checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for this commit on the Mac and on the Windows x64 computer of the owner (D-O21). **Done** 2026-12-25 for commit `10be7fa`, which has this change: on the Mac 561 of 561 tests with Node.js 22.19.0 and 24.22.3, and on Windows 11 x64: 561 tests with Node.js 22.19.0 and 24.24.0, 555 pass and 6 always skip there. The licence check has no finding on both. The results are in pull request #8
- [X] T048 (owner) Before the pull request, run part 2 and steps 1 and 2 of part 3 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner, and open the files after **Keep all** in Microsoft Office there. The agent works there through a session that the owner starts (D-O22). **Done** 2026-12-25, after the pull request and not before it: steps 1 and 2 of part 3 pass on `main` (`0950092`) in DeepSeek Harness 0.3.0-rc.4 on Windows 11 x64, and Microsoft Office opens the files. `npm run check:review` passes 80 of 80 rules for commit `10be7fa`
- [X] T049 (owner) Do part 5 of [quickstart.md](quickstart.md) with the workbook that the agent prepares (SC-007, D-O17). **Done** The owner confirmed this on 2026-12-25
- [X] T050 Write the text of the pull request in a temporary file outside the repository: what changed; the results of T043 to T045 and T046 to T049 with the versions of DeepSeek Harness and the systems, each one marked as real model, stand-in, or direct call; the Sync Impact Report for `.specify/memory/constitution.md`; and what did not run. **Done** 2026-12-24
- [X] T051 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge. **Done** 2026-12-24: the owner told the agent to merge all branches into `main` of the fork. The checks on Windows did not run before the merge and stay open

---

## Dependencies & Execution Order

- **Phase 2** blocks all stories. T003 decides on the design of the editor part.
- **Story 1** first. It needs no editor part.
- **Stories 2 and 3** need story 1. Their editor files are separate, but both change `scripts/desktop-engine.mjs`, `host/review.js`,
  and `client.js`, so these tasks run one after the other.
- **Story 4** needs stories 2 and 3. **Story 5** needs story 4, because a restart uses the copies. **Story 6** needs story 1.
- **Story 7** needs story 1.

## Parallel Example

```text
At the same time, after Phase 3:
  T014  scripts/dsh-review-sheets.tsx
  T022  scripts/dsh-review-docs.ts
  T035  tests of the refusals (with no other change of test/review.test.js at the same time)
```

## Implementation Strategy

- **MVP**: Phases 1 to 5. Word and Excel go together by decision of the owner (D-O2), so there is no version with only
  one of them.
- **Not usable before story 4**: A batch with no entry would pass unseen. Until T029, such a call is undone and refused (T011).
- **One pull request** for the full spec.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001, FR-002, FR-003, FR-004, FR-005 | T008 to T013 |
| FR-006, FR-007, FR-009, FR-010, FR-011, FR-012, FR-013 | T014 to T019, T025 |
| FR-008, FR-014, FR-017 | T014, T022, T024 |
| FR-015, FR-016, FR-018 | T024, T028, T029, T030 |
| FR-019, FR-020, FR-021, FR-023 | T011, T035, T036, T037, T038, T053 |
| FR-022 | T020, T026 |
| FR-024, FR-025, FR-026 | T006, T032, T033, T052 |
| FR-027 | T038, T039 |
| FR-028, FR-029, FR-030, FR-031, FR-032 | T040, T041, T042 |
| SC-001, SC-002, SC-003 | T007, T008, T010, T043, T046 |
| SC-004 | T045 |
| SC-005, SC-006 | T032, T035 |
| SC-007 | T049 |
| SC-008 | T021 |

## Phase 11: Convergence

- [X] T052 In `host/index.js` and `host/files.js`, save the drafts of open reviews one last time before the editor stops at a normal quit, with a time limit so that a silent editor does not hold up the quit, and add a test for Word and one for Excel to `test/review.test.js` per FR-024 (partial)
- [X] T053 In `host/strategy.js` and `host/tools.js`, remove the statement that each edit is saved automatically from the older texts for the agent, because it is wrong while a review is open, and add a test per FR-019 (contradicts)
