# Tasks: Credit, Licence, and Tests on Two Platforms

**Input**: Design documents from `/specs/001-credit-and-tests/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included. FR-007 and SC-004 ask for proof that the licence check rejects broken examples.

**Organization**: One phase for each user story, so that each one can be done and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: `host/` and `client.js` do not change (FR-014). Each text that is added to a document of the first
author is in English and in Chinese (FR-003). Each changed file of the first author gets the line
`Changed in 2026 by the fork billchizhang/dsh-office-live` at its top, in the comment form of the file (FR-006). Nothing is
pushed before T026.

---

## Phase 1: Setup

**Purpose**: A branch and a known start

- [X] T001 In the repository root, create the branch `001-credit-and-tests` from `main` and keep the present changes of `README.md` and `NOTICE`. Check that `git merge-base --is-ancestor 2f11366e0239ae5325ada3d97919301d1af80248 HEAD` ends with 0
- [X] T002 With Node.js 24, run `npm ci --ignore-scripts`, `node --check client.js`, and `npm test` in the repository root. Expected: 24 tests pass, 0 are skipped. Note the versions and the result for the pull request

---

## Phase 2: Foundational

**Purpose**: No tool file can enter a commit by accident

**This phase blocks each commit of the later phases.**

- [X] T003 In `.gitignore`, add the line about the change as a `#` comment at the top, and add at the end: `.claude/`, `.specify/*`, `!.specify/memory/`, `.specify/memory/*`, `!.specify/memory/constitution.md` (FR-017). Check with `git ls-files --cached --others --exclude-standard .specify .claude specs CLAUDE.md`: only the constitution, `CLAUDE.md`, and files in `specs/` are listed

**Checkpoint**: Work on all three stories can start.

---

## Phase 3: User Story 1 - A reader knows whose work this is (Priority: P1) 🎯 MVP

**Goal**: The credit and the true state of the fork are the first things that a reader sees.

**Independent Test**: Read only the README and answer: who wrote the base, where is it, and does this fork run on a Mac today?

- [X] T004 [US1] In `README.md`, directly below the title, add the credit in both languages with a link to `https://github.com/jtliu0416/dsh-office-live`: "Based on DSH Office Live by jtliu0416" and "本项目基于 jtliu0416 的 DSH Office Live" (FR-001). Nothing else is between the title and the credit
- [X] T005 [US1] In `README.md`, below the credit, add a short block in both languages (FR-002, FR-003): this is a fork; its functions are the same as version 0.4.0 today, and it runs only on Windows x64; macOS, English, and a review of the changes of the agent are planned and not available yet; the fork has source code only
- [X] T006 [US1] In `README.md`, mark the download link, the checksum link, and the section about the offline installation as the release of the first author, in both languages. Change the link "报告问题" so that it says that it is only for the packages of version 0.4.0 of the first author, and add that a problem of the fork does not go there (FR-003)
- [X] T007 [US1] Read `README.md` in a rendered view and check each scenario of story 1, in English and in Chinese. Correct what is not clear

**Checkpoint**: The README is correct on its own. The "About" text on GitHub follows in T027.

---

## Phase 4: User Story 2 - A contributor gets a test result for both platforms (Priority: P1)

**Goal**: Each pull request has a result for Windows and for macOS.

**Independent Test**: Add a test that fails only on macOS to a scratch copy: `npm test` fails on the Mac.

- [X] T008 [P] [US2] In `.github/workflows/test.yml`, add the line about the change, set the name to "Tests", and use a matrix of `windows-latest` and `macos-latest` with Node.js `22.19.0` and `24.x`, `fail-fast: false`, and 10 minutes for each job. Keep the three triggers, the read permission, and `persist-credentials: false`. After the setup of Node.js, print the system, the processor, and the version with `node -p`, and fail when the system is `darwin` and the processor is not `arm64` ([contracts/ci.md](contracts/ci.md), FR-010 to FR-013)
- [X] T009 [P] [US2] In `CONTRIBUTING.md`, add the line about the change, and add the commands of the local tests for macOS next to the ones for PowerShell, in both languages. Say that the tests need no key and no editor, and that a pull request runs them on both systems
- [X] T010 [P] [US2] In `CLAUDE.md`, correct the sentences about CI: it runs on Windows and macOS with Node.js 22.19.0 and 24.x
- [X] T011 [US2] (owner) Turn on the workflows on the Actions page of the fork. The agent then checks that `gh api repos/billchizhang/dsh-office-live/actions/workflows --jq .total_count` is not 0 and that `.github/workflows/test.yml` is in the list

**Checkpoint**: The workflow file is ready. Its first run comes with the pull request (T026).

---

## Phase 5: User Story 3 - A person who reuses the code finds the licence facts (Priority: P2)

**Goal**: Each change of a file of the first author is stated, a check proves it, and the rules of the project are public.

**Independent Test**: Run the check on the fork: zero findings. Break a copy in three ways: each one gives the expected finding.

### Tests for User Story 3

- [X] T012 [P] [US3] Write `test/licence.test.js` for `findings({ base, now, moved, record })` with made-up files and no Git. Cases: good; changed licence; removed line of `NOTICE`; lines of `NOTICE` in a different order; missing copyright line of the fork; changed file with no line; line below `#!`; JSON file that is named and that is not named in `NOTICE`; Windows line endings; new file; deleted file; renamed file with the same and with changed content; copied file with changed content, where a new file has the old name. Run it and see it fail
- [X] T013 [P] [US3] Create `scripts/fork.json` with `fork`, `upstream`, `base` ("40 characters, and an ancestor of `HEAD`"), and `copyright`, with the values in [data-model.md](data-model.md)

### Implementation for User Story 3

- [X] T014 [US3] Write the function `findings` in `scripts/licence.mjs` with the rules `licence`, `notice`, and `statement` of [contracts/licence-check.md](contracts/licence-check.md). A statement counts only "in the first 5 lines of the file", or as the path in the section of the fork in `NOTICE`. Each finding has `rule`, `file`, and `text` in both languages. T012 passes (depends on T012, T013)
- [X] T015 [US3] Write the command in `scripts/licence.mjs`: read the base with `git`, compare it with the working copy, also for names with Chinese characters (`-z`) and for renamed and copied files (`-M -C`, because a new file can take the old name), check the rule `base`, print the findings, and end with 0, 1, or 2 as in the contract. A base commit that is not in the clone gives 2 and the text how to get the history (depends on T014)
- [X] T016 [US3] Add `"check:licence": "node scripts/licence.mjs"` to `package.json`, and name `package.json` as a changed file in the section of the fork in `NOTICE`, with no change of a line above it (FR-005, FR-006). `npm run check:licence` has zero findings (depends on T003 to T009, T015)
- [X] T017 [US3] In `.github/workflows/test.yml`, check out with `fetch-depth: 0` and run `npm run check:licence` as the last step (depends on T008, T016)
- [X] T018 [US3] In `CONTRIBUTING.md`, add in both languages: the rules FR-004 to FR-008 as steps for a contributor with one example line; `npm run check:licence`; where the constitution and the specs are; and that the commands `/speckit-...` need [Spec Kit](https://github.com/github/spec-kit) 1.2.5, which is not in the repository (FR-009, FR-017) (depends on T009)
- [X] T019 [US3] In `CLAUDE.md`, add `npm run check:licence` to the commands and correct the text that says that `node --check client.js` is the only other check of CI (depends on T010)
- [X] T020 [US3] In `.specify/memory/constitution.md`, move the comment "Sync Impact Report" out of the file and keep its text for the pull request, remove the two lines of step 1 from "Known Gaps" (FR-015), and set its next patch version with the date of the change
- [X] T021 [US3] Search `specs/`, `CLAUDE.md`, and `.specify/memory/constitution.md` for an email address, a path with a user name, an inventory of the computer of the owner, and the name of another project (FR-016). Correct each one

**Checkpoint**: All three stories are complete on the local computer.

---

## Phase 6: Polish and Proof

**Purpose**: Evidence for each success criterion, then the pull request

- [X] T022 Run part 1 of [quickstart.md](quickstart.md) with Node.js 24 in the repository root. Check that `git diff --stat 2f11366 -- host client.js locale` is empty (FR-014)
- [X] T023 [P] Do part 2 of [quickstart.md](quickstart.md) in a copy of the folder outside the repository: the three broken examples give the three expected findings (SC-004)
- [X] T024 [P] Do part 5 of [quickstart.md](quickstart.md) on the list of `git ls-files --cached --others --exclude-standard`: all files of FR-016, and zero files of Spec Kit (SC-006)
- [X] T025 Write the text of the pull request in a temporary file outside the repository: what changed, the results of T002 and T022 to T024 with versions, the Sync Impact Report from `.specify/memory/constitution.md`, and what did not run
- [X] T026 (owner) Ask the owner for permission to commit, to push the branch, and to open the pull request, because the rules and specs become public with the push. Then open it with `gh pr create --repo billchizhang/dsh-office-live --base main`, so that it never goes to the repository of the first author
- [X] T027 (owner) Ask the owner for permission to change the "About" text on GitHub. Then set it with `gh repo edit billchizhang/dsh-office-live --description "..."` to a text that starts with "Based on DSH Office Live by jtliu0416" and has the Chinese form too (SC-003)
- [X] T028 Read the result of the two Windows jobs of `.github/workflows/test.yml`, and run the Mac checks of [contracts/ci.md](contracts/ci.md) for the same commit: 24 present tests and the new ones pass, 0 are skipped, and the Windows jobs end in 10 minutes or less (SC-001, SC-002). Correct a fault and run again
- [X] T029 Do the second half of part 3 of [quickstart.md](quickstart.md): in a scratch copy on the Mac, add a test that fails only on macOS, see `npm test` fail, remove the test, and see it pass
- [X] T030 Do part 4 of [quickstart.md](quickstart.md) in a window of 1440 x 900: the page of the fork and `README.md` (depends on T026, T027)
- [X] T031 (owner) Read `README.md` and answer the two questions of part 4 of [quickstart.md](quickstart.md) from its text alone (SC-005, D-O17), and decide on the merge. The agent does not merge on its own. **Done** The owner confirmed this on 2026-12-25. Pull request #1 is merged

---

## Dependencies & Execution Order

- **Phase 1** first, then **Phase 2**. T003 comes before each commit.
- **Stories 1, 2, and 3** can start after Phase 2. T016 needs the lines about the change in all files that changed, so story 3
  ends last. T017, T018, and T019 continue files of story 2.
- **Phase 6** needs all three stories. T022 to T024 come before T025, and T026 comes before T028 to T031.
- **Owner**: T011 can be done at any time before T026. T026, T027, and T031 need the owner.

### Parallel Opportunities

- T008, T009, and T010 change three different files. They can run at the same time as T004 to T007.
- T012 and T013 are two new files.
- T023 and T024 do not depend on each other.

## Parallel Example

```text
At the same time, after T003:
  T004 to T007  README.md
  T008          .github/workflows/test.yml
  T009          CONTRIBUTING.md
  T010          CLAUDE.md
  T012, T013    test/licence.test.js, scripts/fork.json
```

## Implementation Strategy

- **MVP**: Phases 1 to 3. The README then gives the correct credit, which is the condition for each other change.
- **Then**: Story 2, so that all later work has a result for both systems. Then story 3.
- **One pull request**: The constitution asks for one pull request for each spec, so all stories go into the same one.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001, FR-002, FR-003 | T004, T005, T006, T009, T018 |
| FR-004, FR-005, FR-006, FR-007 | T003, T008, T009, T012 to T017 |
| FR-008, FR-009 | T001, T016, T018 |
| FR-010, FR-011, FR-012, FR-013 | T002, T008, T011, T028 |
| FR-014 | T022 |
| FR-015 | T020 |
| FR-016, FR-017 | T003, T018, T020, T021, T024 |
| SC-001, SC-002 | T028 |
| SC-003 | T004, T027, T030 |
| SC-004 | T012, T023 |
| SC-005 | T031 |
| SC-006 | T024 |

## Phase 7: Convergence

- [X] T032 In `scripts/licence.mjs`, keep each object that Git writes for the check in the temporary folder, so that the folder `.git` of the user stays as it is, per contracts/licence-check.md "changes no file" (contradicts)

## Phase 8: Change of D-O19

- [X] T033 In `.github/workflows/test.yml`, remove the macOS runner and the check of its processor, and give the workflow its first name back. Correct `CONTRIBUTING.md`, `CLAUDE.md`, rule 4 of `.specify/memory/constitution.md`, the documents of this spec, and the lines about macOS in CI in the specs 002 to 006 (FR-010, D-O19). This replaces the macOS part of T008, T009, and T010

## Phase 9: Change of D-O21 and D-O22

- [X] T034 Remove `.github/workflows/test.yml`. Correct `CONTRIBUTING.md`, `CLAUDE.md`, rule 4 of `.specify/memory/constitution.md`, the documents of this spec, and the lines about GitHub runs and the Windows computer in the specs 002 to 006 (FR-010, D-O21, D-O22). This replaces the workflow part of T008, T011, T017, T028, and T033
- [X] T035 Run the checks of [contracts/ci.md](contracts/ci.md) for the last commit on the Windows x64 computer, through the session that the owner starts there, and write the result into the pull request (FR-010, D-O22). **Done** 2026-12-25 for commit `10be7fa`, on Windows 11 x64: 561 tests with Node.js 22.19.0 and 24.24.0, 555 pass and 6 always skip there, and the licence check has no finding. The result is in pull request #8
