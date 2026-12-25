# Tasks: Review of Agent Changes in PowerPoint

**Input**: Design documents from `/specs/005-powerpoint-review/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md). Spec 004 is merged.

**Tests**: Included. SC-001 to SC-003 ask for them.

**Organization**: One phase for each user story. The comparison of two presentations comes first, because all stories use it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: The list, the words, and the buttons are the ones of spec 004 (FR-004). The rules for texts, lines about
the change, and made-up documents are the ones of spec 004 too.

---

## Phase 1: Setup

- [X] T001 In the repository root, create the branch `005-powerpoint-review` from `main` after spec 004 is merged, and run `npm test` and `npm run check:review`. **Done** 2026-12-24, as in T001 of spec 003
- [x] T002 In `scripts/review-deck.mjs`, for the tests and for `scripts/review-check.mjs`, make the example presentation of [quickstart.md](quickstart.md): 8 slides with a picture, a chart, a video, an animation, speaker notes, and a link from slide 1 to slide 6, all made up

---

## Phase 2: Foundational

**Purpose**: Proof points, and the comparison that finds each change

- [X] T003 With the present editor and the file of T002, answer the proof points S1 and S2 of [research.md](research.md): the bytes and the numbers of slides that did not change, and the IDs of elements after a save and a new start. Also take a first look at S3: put one old slide back by hand in a copy of the file, with a small script outside the repository, and open it in the editor and in Microsoft PowerPoint, because `putBack` depends on it. Write the results into [research.md](research.md). If one fails, use its second choice and correct [contracts/deck.md](contracts/deck.md). **Done** 2026-12-24, with Microsoft PowerPoint 16.115.3 for Mac as the last part
- [x] T004 [P] Write `test/deck.test.js` for `compareDecks` and `slideState` with small made-up packages: changed text, new and deleted element, new and deleted slide, new order, notes, layout, theme, master, and an unknown part. Run it and see it fail
- [x] T005 Create `host/deck.js` with `compareDecks` and `slideState`, with limits for the size of a file and its parts (B-005-7). T004 passes (depends on T003, T004)

**Checkpoint**: Each change of a presentation is found with no editor.

---

## Phase 3: User Story 1 - See and decide on a batch of slide changes (Priority: P1) 🎯 MVP

**Goal**: One entry with frames, **Keep**, and **Discard**.

**Independent Test**: Change elements on two slides, look at the frames, and discard the batch.

- [X] T006 [US1] In `host/review.js`, make each agent call in a `.pptx` file one batch with the fields of [data-model.md](data-model.md), from `compareDecks` on the copy and the saved draft. A file that cannot be compared (`deck.size`, `deck.invalid`) gives one entry for the full file (B-005-7). **Discard** of the last batch with no later edit puts the full copy back (FR-003, FR-005). Add tests to `test/review.test.js` (depends on T005)
- [X] T007 [US1] In `host/quick.js`, make a quick edit of text boxes one batch in the same review
- [x] T008 [US1] Write `scripts/dsh-review-slides.tsx` with `dsh:review-frames` and `dsh:review-goto` as in [contracts/slide-frames.md](contracts/slide-frames.md), and connect it at the 3 places in `scripts/desktop-engine.mjs`, with tests in `test/desktop.test.js` (FR-002, D-O13)
- [X] T009 [US1] In `client.js`, show the entry with the slides, the count of changed elements, and each change with no frame in words. Send the frames when the editor is ready and after each new version of the review, and go to a slide from the list (FR-002, FR-003, FR-004). Remove the notice that PowerPoint saves directly (FR-008). Add tests to `test/review-panel.test.js` (depends on T006, T008)
- [X] T010 [US1] Build with `npm run setup`, and check the frames with zoom, scroll, and a moved element (proof point S4). Check in `scripts/review-check.mjs` that no frame is in the saved file (depends on T008, T009). Done on macOS on 2026-12-24: a full `npm run setup` from the joined source of specs 004 and 005, 9 rules for the frames in `scripts/review-check.mjs`, and a run of the real panel with the host part and the editor by direct tool calls. Not in DeepSeek Harness itself (T012), and not on Windows (T026)

**Checkpoint**: One batch works with the real editor.

---

## Phase 4: User Story 2 - The original file waits in all three file types (Priority: P1)

**Goal**: One rule with no exception.

**Independent Test**: The tests of spec 004 for the original file, with a PowerPoint file.

- [X] T011 [US2] In `test/review.test.js`, run each rule of the table at its top that applies to PowerPoint also for a `.pptx` file: all paths to the original, the refusals, the restart, the note for the agent, and the switch. Run them and see the missing ones fail (FR-001, SC-001, SC-002). Correct `host/review.js`, `host/tools.js`, and `host/strategy.js` where a rule tests for Word or Excel (depends on T006)
- [X] T012 [US2] Stop DeepSeek Harness by force in an open review of a presentation and start it again: the review and its frames are there. Add the case with the stand-in for the editor to `test/review.test.js`. Done: the tests with the stand-in, and a forced stop of the host and the editor with the real panel on macOS, and on 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 itself. After the start, the review of slides 3 and 7 and the frame were there, and the original had not changed

---

## Phase 5: User Story 3 - Decide on several batches (Priority: P2)

**Goal**: One batch goes, and another one stays.

**Independent Test**: Two changes on different slides, then two on the same slide, with decisions in both orders.

- [x] T013 [US3] In `test/deck.test.js`, add tests for `putBack` with each case of "Put slides back" in [data-model.md](data-model.md). All other slides have the same bytes, no link points to a missing part, and no part stays that nothing uses. Run them and see them fail (FR-005, FR-007)
- [x] T014 [US3] Add `putBack` to `host/deck.js` as in [contracts/deck.md](contracts/deck.md). It returns bytes, checks its own result, and refuses a batch with `shared` or `other` (depends on T013)
- [X] T015 [US3] In `host/review.js`, find the batches that depend on each other and the slides with later edits, select one of the three cases of R2 in [research.md](research.md), and ask before anything else goes away. The result of `putBack` goes to a temporary file first, and then in place of the draft. The removed state goes to the history (FR-006). Add tests to `test/review.test.js` (depends on T014)
- [X] T016 [US3] In `client.js`, show the question with the later batches and the slides with later edits, and add tests to `test/review-panel.test.js` (depends on T015)
- [X] T017 [US3] Add all kinds of content to `scripts/review-check.mjs`: discard each batch, save, and compare each slide with the one from before (proof point S3, SC-003). Measure the time to compare a file of 50 MB and write it down (depends on T010, T014) Done on macOS on 2026-12-24: 13 rules, one for each kind of content, and one for **Keep all**. The time for 50 MB is in [research.md](research.md). After three breaks of the way back in scratch copies (order, type of a part, later change), 1, 1, and 11 of these rules failed

---

## Phase 6: Polish and Proof

- [X] T018 [P] In `README.md` and `README.zh.md`, say that the original waits in all three file types, and that PowerPoint has a decision for each batch and not for each element (FR-009)
- [X] T019 [P] In `NOTICE`, name the change of the PowerPoint editor, and correct `CLAUDE.md` for `host/deck.js` and `scripts/dsh-review-slides.tsx` (FR-010)
- [X] T020 [P] Remove the line of step 5 from "Known Gaps" in `.specify/memory/constitution.md` and set its next patch version (FR-011)
- [X] T021 Run `npm test`, `npm run check:licence`, and `npm run check:review` on the Mac in the repository root Result on 2026-12-24 with Node.js 24.22.3 and 22.19.0 on an Apple silicon Mac: 536 of 536 tests, no licence finding, and 77 of 77 rules in the real editor. Again after the last repairs of this day: 542 of 542 tests and 80 of 80 rules. T025 runs them again for the final commit
- [X] T022 Open the files after **Keep all** and after **Discard** of single slides in Microsoft PowerPoint, as in part 4 of [quickstart.md](quickstart.md) (SC-004). **Done** 2026-12-24 with Microsoft PowerPoint 16.115.3 for Mac: a file after **Keep all**, a file after **Discard** of single slides, a file with a deleted and a moved slide, and a file in which `putBack` put back three deleted slides (chart, film, animation). None shows a repair message or a frame. The film, the animation, and the link play, also on the slides that were put back. The film has no click action in the example, so it was started with the Play button
- [X] T023 (owner) Ask the owner for permission to use their model account, and do part 3 of [quickstart.md](quickstart.md). **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon) with the real model DeepSeek-V4.1-Flash: all eight steps are correct. The faults that these steps showed are in the common part, see B-004-29 to B-004-33 in the decisions of spec 004
- [X] T024 In a scratch copy of the repository, break each rule for `.pptx` files in `test/review.test.js` and each rule of `test/deck.test.js` one time and see its test fail. Note each result (constitution, Principle VIII) Done on 2026-12-24: 98 breaks, and each one made a test fail
- [X] T025 (owner) Ask the owner for permission to commit and to push the branch. Then run the checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for this commit on the Mac and on the Windows x64 computer of the owner (D-O21). **Done** 2026-12-25 for commit `10be7fa`, which has this change: on the Mac 561 of 561 tests with Node.js 22.19.0 and 24.22.3, and on Windows 11 x64: 561 tests with Node.js 22.19.0 and 24.24.0, 555 pass and 6 always skip there. The licence check has no finding on both. The results are in pull request #8
- [X] T026 (owner) Before the pull request, run part 2 and step 1 of part 3 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner, and open the file after **Keep all** in Microsoft PowerPoint there. The agent works there through a session that the owner starts (D-O22). **Done** 2026-12-25, after the pull request and not before it: step 1 of part 3 passes on `main` (`0950092`) in DeepSeek Harness 0.3.0-rc.4 on Windows 11 x64, and Microsoft PowerPoint opens the file. `npm run check:review` passes 80 of 80 rules for commit `10be7fa`
- [X] T027 (owner) Do part 5 of [quickstart.md](quickstart.md) after the review in Excel is known (SC-005, D-O17). **Done** The owner confirmed this on 2026-12-25
- [X] T028 Write the text of the pull request in a temporary file outside the repository: what changed; the results of T021 to T023 and T024 to T027 with the versions of DeepSeek Harness and the systems, each one marked as real model, stand-in, or direct call; the Sync Impact Report for `.specify/memory/constitution.md`; and what did not run. **Done** 2026-12-24
- [X] T029 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge. **Done** 2026-12-24: the owner told the agent to merge all branches into `main` of the fork. The checks on Windows did not run before the merge and stay open

---

## Dependencies & Execution Order

- **Phase 2** blocks all stories. T003 decides how slides and elements are compared.
- **Story 1** first. **Story 2** needs T006. **Story 3** needs story 1.
- T006, T011, and T015 all change `host/review.js`, so they run one after the other.

## Parallel Example

```text
At the same time, after T005:
  T006  host/review.js
  T008  scripts/dsh-review-slides.tsx, scripts/desktop-engine.mjs
  T013  test/deck.test.js
```

## Implementation Strategy

- **MVP**: Phases 1 to 4. One batch at a time, and the rule for the original holds in all three file types.
- **Then**: Story 3. Until T015, **Discard** of an earlier batch asks and puts the full copy back.
- **One pull request** for the full spec.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001 | T011, T012 |
| FR-002, FR-003, FR-004, FR-008 | T006, T008, T009, T010 |
| FR-005, FR-007 | T006, T013, T014, T017 |
| FR-006 | T015, T016 |
| FR-009, FR-010, FR-011 | T018, T019, T020 |
| SC-001, SC-002 | T011, T024 |
| SC-003 | T003, T017 |
| SC-004 | T022 |
| SC-005 | T027 |

## Phase 7: Convergence

- [X] T030 In `host/slides.js` and `host/review.js`, name a later change of the user to the sections before a **Discard** of a new order puts the old sections back, with tests in `test/review.test.js` per FR-006 (partial). Done on 2026-12-24. The new test failed before the change
- [X] T031 In `host/slides.js`, count an order that the user changed during the call as an edit of the user, with a test, per FR-006 (partial). Done on 2026-12-24. The new test failed before the change
- [X] T032 In `scripts/dsh-review-slides.tsx`, keep the label of a frame inside the visible slide at each width and zoom, with a rule in `scripts/review-check.mjs`, per contracts/slide-frames.md (partial). Done on 2026-12-24. The new rule fails with the editor from before the change
