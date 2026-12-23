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

- [ ] T001 In the repository root, create the branch `005-powerpoint-review` from `main` after spec 004 is merged, and run `npm test` and `npm run check:review`
- [ ] T002 In `scripts/review-check.mjs`, make the example presentation of [quickstart.md](quickstart.md): 8 slides with a picture, a chart, a video, an animation, speaker notes, and a link from slide 1 to slide 6, all made up

---

## Phase 2: Foundational

**Purpose**: Proof points, and the comparison that finds each change

- [ ] T003 With the present editor and the file of T002, answer the proof points S1 and S2 of [research.md](research.md): the bytes and the numbers of slides that did not change, and the IDs of elements after a save and a new start. Also take a first look at S3: put one old slide back by hand in a copy of the file, with a small script outside the repository, and open it in the editor and in Microsoft PowerPoint, because `putBack` depends on it. Write the results into [research.md](research.md). If one fails, use its second choice and correct [contracts/deck.md](contracts/deck.md)
- [ ] T004 [P] Write `test/deck.test.js` for `compareDecks` and `slideState` with small made-up packages: changed text, new and deleted element, new and deleted slide, new order, notes, layout, theme, master, and an unknown part. Run it and see it fail
- [ ] T005 Create `host/deck.js` with `compareDecks` and `slideState`, with the size limits of `host/templates.js` for a file and its parts. T004 passes (depends on T003, T004)

**Checkpoint**: Each change of a presentation is found with no editor.

---

## Phase 3: User Story 1 - See and decide on a batch of slide changes (Priority: P1) 🎯 MVP

**Goal**: One entry with frames, **Keep**, and **Discard**.

**Independent Test**: Change elements on two slides, look at the frames, and discard the batch.

- [ ] T006 [US1] In `host/review.js`, make each agent call in a `.pptx` file one batch with the fields of [data-model.md](data-model.md), from `compareDecks` on the copy and the saved draft. **Discard** of the last batch with no later edit puts the full copy back (FR-003, FR-005). Add tests to `test/review.test.js` (depends on T005)
- [ ] T007 [US1] In `host/quick.js`, make a quick edit of text boxes one batch in the same review
- [ ] T008 [US1] Write `scripts/dsh-review-slides.tsx` with `dsh:review-frames` and `dsh:review-goto` as in [contracts/slide-frames.md](contracts/slide-frames.md), and connect it at the 3 places in `scripts/desktop-engine.mjs`, with tests in `test/desktop.test.js` (FR-002, D-O13)
- [ ] T009 [US1] In `client.js`, show the entry with the slides, the count of changed elements, and each change with no frame in words. Send the frames when the editor is ready and after each new version of the review, and go to a slide from the list (FR-002, FR-003, FR-004). Remove the notice that PowerPoint saves directly (FR-008). Add tests to `test/review-panel.test.js` (depends on T006, T008)
- [ ] T010 [US1] Build with `npm run setup`, and check the frames with zoom, scroll, and a moved element (proof point S4). Check in `scripts/review-check.mjs` that no frame is in the saved file (depends on T008, T009)

**Checkpoint**: One batch works with the real editor.

---

## Phase 4: User Story 2 - The original file waits in all three file types (Priority: P1)

**Goal**: One rule with no exception.

**Independent Test**: The tests of spec 004 for the original file, with a PowerPoint file.

- [ ] T011 [US2] In `test/review.test.js`, run each rule of the table at its top that applies to PowerPoint also for a `.pptx` file: all paths to the original, the refusals, the restart, the note for the agent, and the switch. Run them and see the missing ones fail (FR-001, SC-001, SC-002). Correct `host/review.js`, `host/tools.js`, and `host/strategy.js` where a rule tests for Word or Excel (depends on T006)
- [ ] T012 [US2] Stop DeepSeek Harness by force in an open review of a presentation and start it again: the review and its frames are there. Add the case with the stand-in for the editor to `test/review.test.js`

---

## Phase 5: User Story 3 - Decide on several batches (Priority: P2)

**Goal**: One batch goes, and another one stays.

**Independent Test**: Two changes on different slides, then two on the same slide, with decisions in both orders.

- [ ] T013 [US3] In `test/deck.test.js`, add tests for `putBack` with each case of "Put slides back" in [data-model.md](data-model.md). All other slides have the same bytes, no link points to a missing part, and no part stays that nothing uses. Run them and see them fail (FR-005, FR-007)
- [ ] T014 [US3] Add `putBack` to `host/deck.js` as in [contracts/deck.md](contracts/deck.md). It writes to a temporary file first and refuses a batch with `shared` or `other` (depends on T013)
- [ ] T015 [US3] In `host/review.js`, find the batches that depend on each other and the slides with later edits, select one of the three cases of R2 in [research.md](research.md), and ask before anything else goes away. The removed state goes to the history (FR-006). Add tests to `test/review.test.js` (depends on T014)
- [ ] T016 [US3] In `client.js`, show the question with the later batches and the slides with later edits, and add tests to `test/review-panel.test.js` (depends on T015)
- [ ] T017 [US3] Add all kinds of content to `scripts/review-check.mjs`: discard each batch, save, and compare each slide with the one from before (proof point S3, SC-003). Measure the time to compare a file of 50 MB and write it down (depends on T010, T014)

---

## Phase 6: Polish and Proof

- [ ] T018 [P] In `README.md` and `README.zh.md`, say that the original waits in all three file types, and that PowerPoint has a decision for each batch and not for each element (FR-009)
- [ ] T019 [P] In `NOTICE`, name the change of the PowerPoint editor, and correct `CLAUDE.md` for `host/deck.js` and `scripts/dsh-review-slides.tsx` (FR-010)
- [ ] T020 [P] Remove the line of step 5 from "Known Gaps" in `.specify/memory/constitution.md` and set its next patch version (FR-011)
- [ ] T021 Run `npm test`, `npm run check:licence`, and `npm run check:review` on the Mac in the repository root
- [ ] T022 Open the files after **Keep all** and after **Discard** of single slides in Microsoft PowerPoint, as in part 4 of [quickstart.md](quickstart.md) (SC-004)
- [ ] T023 (owner) Ask the owner for permission to use their model account, and do part 3 of [quickstart.md](quickstart.md)
- [ ] T024 In a scratch copy of the repository, break each rule for `.pptx` files in `test/review.test.js` and each rule of `test/deck.test.js` one time and see its test fail. Note each result (constitution, Principle VIII)
- [ ] T025 (owner) Ask the owner for permission to commit and to push the branch. Then start `.github/workflows/test.yml` for it by hand: the Windows jobs pass. Run the Mac checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for the same commit on the Mac of the owner (D-O19)
- [ ] T026 (owner) Before the pull request, run part 2 and step 1 of part 3 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner, and open the file after **Keep all** in Microsoft PowerPoint there. The agent cannot reach this computer (D-O15)
- [ ] T027 (owner) Do part 5 of [quickstart.md](quickstart.md) after the review in Excel is known (SC-005, D-O17)
- [ ] T028 Write the text of the pull request in a temporary file outside the repository: what changed; the results of T021 to T023 and T024 to T027 with the versions of DeepSeek Harness and the systems, each one marked as real model, stand-in, or direct call; the Sync Impact Report for `.specify/memory/constitution.md`; and what did not run
- [ ] T029 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge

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
