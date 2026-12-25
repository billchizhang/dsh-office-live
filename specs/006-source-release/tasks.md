# Tasks: Source Release 0.5.0

**Input**: Design documents from `/specs/006-source-release/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/release.md](contracts/release.md), [quickstart.md](quickstart.md). Specs 001 to 005 are merged.

**Tests**: Included. One test keeps the version, the name, and the links correct ([contracts/release.md](contracts/release.md)).

**Organization**: One phase for each user story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: No package, no compiled editor, and no GitHub release with files (FR-001). The internal name
`dsh-office-live` does not change (FR-007). The offline scripts and `docs/OFFLINE.txt` keep their version.

---

## Phase 1: Setup

- [X] T001 In the repository root, create the branch `006-source-release` from `main` after spec 005 is merged, and run `npm test` with Node.js 24. **Done** 2026-12-24, as in T001 of spec 003

---

## Phase 2: Foundational

- [X] T002 Write `test/release.test.js` with the rules of [contracts/release.md](contracts/release.md): the version in each place of [data-model.md](data-model.md), the public name, the internal name, the permitted links to the first author, and the sentences about source code only, support, and the open tool port. Run it and see it fail — done on 2026-12-24. 6 of its 7 first rules failed before the change

---

## Phase 3: User Story 1 - Go to a version from source and back (Priority: P1) 🎯 MVP

**Goal**: The owner gets to 0.5.0 and back with only the guide, and no data is lost.

**Independent Test**: Go from the version before to 0.5.0 and back with older versions and a template.

- [X] T003 [US1] Set the version 0.5.0 in `package.json`, `package-lock.json`, and `clientInfo` in `host/runtime.js`, and name `package-lock.json` as a changed file in the section of the fork in `NOTICE`, because it cannot hold a comment (FR-004, FR-013) — done on 2026-12-24. The licence check also asked for `locale/zh.json` in `NOTICE`
- [X] T004 [US1] In `docs/INSTALL.md` and `docs/INSTALL.zh.md`, set the version and write the update, the way back, and the removal with one folder for each version, how to delete an old folder, and that open reviews must be finished before the way back (FR-003, R1 and R3 in [research.md](research.md)) — done on 2026-12-24, with a clone for each version (B-006-3)
- [X] T005 [P] [US1] Write the entry for 0.5.0 in `CHANGELOG.md` and `CHANGELOG.zh.md` with the parts of [data-model.md](data-model.md): the line between both projects, the changes, the GenOffice commit, the tested versions, and the known limits (FR-002) — done on 2026-12-24. The date comes in with T018
- [X] T006 [US1] In `scripts/desktop.mjs`, name the other folder and how to remove it when a plugin with the same name is connected, and change nothing. Add a test to `test/desktop.test.js` — done on 2026-12-24, also for a connected folder that is gone (B-006-4)
- [X] T007 [US1] Do parts 1 to 5 of [quickstart.md](quickstart.md) on the Mac with a test profile and only `docs/INSTALL.md`, from the merge commit of spec 003 to 0.5.0 and back (SC-001, SC-002) (depends on T003 to T006) — done on 2026-12-24 with macOS 27.2.1, Node.js 24.22.3, a test profile, the real panel in a test page, the real editor, and direct tool calls. The start was the last commit of the branch of spec 003, because its merge commit does not exist yet. All older versions, the template, and the open review were there after each way. DeepSeek Harness itself did not run

**Checkpoint**: The way to 0.5.0 and back works on the Mac.

---

## Phase 4: User Story 2 - Know what the repository is (Priority: P2)

**Goal**: A visitor knows the name, the origin, and what they can expect.

**Independent Test**: The owner reads only the page and finds what it is, how to get it, and who wrote the base.

- [X] T008 [US2] Set the public name "DSH MS Office Editor" with "based on DSH Office Live" in `locale/en.json`, `locale/zh.json`, both blocks of `client.js`, and the description in `package.json` (FR-006, FR-007) — done on 2026-12-24 (B-006-6)
- [X] T009 [US2] In `package.json`, lead `repository` and `homepage` to the fork and remove `bugs`. Lead the other links in `docs/INSTALL.md` and `docs/INSTALL.zh.md` to the fork, except for the package of the first author (FR-012) — done on 2026-12-24
- [X] T010 [US2] Take three English pictures on the Mac from the final version with made-up documents (editing, review, version list) and put them into `docs/images/en/`. No name of an account, no path, and no other window is in them (FR-011) — done on 2026-12-24 with made-up documents in a test page
- [X] T011 [US2] In `README.md` and `README.zh.md`, write the public name, the credit, the installation from source, the table of tested versions, the functions, the limits with the open tool port, the privacy facts, and the sentences about source code only, support, and problems of the fork (FR-008, FR-009, FR-010, FR-012). `README.md` shows the pictures of T010 (depends on T010) — done on 2026-12-24 (B-006-5). The table of tested versions and both change logs get a line for Windows after T016
- [X] T012 [P] [US2] Check in `NOTICE` that the five patches from KnowWork, each change of the fork in the editor, and the statement about a compiled build are there (FR-013, FR-014) — done on 2026-12-24. The names of the five patches, `dsh-block-marks.ts`, `dsh-selection.ts`, and the Dock setting were missing and are there now

**Checkpoint**: `test/release.test.js` passes.

---

## Phase 5: Polish and Proof

- [X] T013 [P] Correct the list of places with the version in `CLAUDE.md`, `CONTRIBUTING.md`, and `CONTRIBUTING.zh.md`, and the steps of a release from source — done on 2026-12-24
- [X] T014 Run `npm test`, `npm run check:licence` (SC-003), `npm run check`, and `npm run check:review` in the repository root, and look at `git ls-files` for a document, a key, a name of a user, or a compiled file — done on 2026-12-24 with macOS 27.2.1: 547 tests on Node.js 24.22.3 and 22.19.0, the licence check, `npm run check`, and 78 rules in the real editor. Again after the last repairs of this day: 552 of 552 tests and 80 of 80 rules. The files in Git have no document, key, user name, or compiled file
- [X] T015 (owner) Ask the owner for permission to commit and to push the branch. Then run the checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for this commit on the Mac and on the Windows x64 computer of the owner (D-O21). **Done** 2026-12-25 for commit `10be7fa`, which has this change: on the Mac 561 of 561 tests with Node.js 22.19.0 and 24.22.3, and on Windows 11 x64: 561 tests with Node.js 22.19.0 and 24.24.0, 555 pass and 6 always skip there. The licence check has no finding on both. The results are in pull request #8
- [X] T016 (owner) Before the pull request, do parts 1 to 5 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner, from version 0.4.0 to 0.5.0 and back (SC-001, SC-002). The agent works there through a session that the owner starts (D-O22). **Done** 2026-12-25, after the pull request and not before it: parts 1 to 5 pass on Windows 11 x64 in DeepSeek Harness 0.3.0-rc.4, from version 0.4.0 to `main` (`0950092`), back, and removal. Not checked in the real app: that other plugins stay, because the profile has no other plugin
- [X] T017 (owner) Read `README.md` and answer the questions of part 6 of [quickstart.md](quickstart.md) from its text alone (SC-004, D-O17). **Done** The owner confirmed this on 2026-12-25
- [X] T018 Write the text of the pull request in a temporary file outside the repository, with the result of each gate of [contracts/release.md](contracts/release.md), the versions, and each gate that did not run. Set the date in both change logs. **Done** 2026-12-24. The date in the change logs comes with the tag
- [X] T019 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge. **Done** 2026-12-24: the owner told the agent to merge all branches into `main` of the fork. The checks on Windows did not run before the merge and stay open. They come before the tag (T021)
- [ ] T020 After the merge, check that the merge commit has the same content as the commit that was tested (`git rev-parse <commit>^{tree}` gives the same value for both). If the content is different, run the gates of [contracts/release.md](contracts/release.md) again on the merge commit
- [ ] T021 (owner) The owner sets the tag `v0.5.0` on this commit as in [contracts/release.md](contracts/release.md), or tells the agent to do it for this one version. The tag never moves (FR-001, FR-005) (depends on T020)

---

## Dependencies & Execution Order

- T002 comes first. **Story 1** and **story 2** can then run at the same time, except that T003 and T008, T009 change `package.json`,
  and T004 and T009 change `docs/INSTALL.md`.
- T010 needs the final panel with the new name (T008). T011 needs T010.
- T021 is the last task and needs all others.

## Parallel Example

```text
At the same time, after T003:
  T004  docs/INSTALL.md and docs/INSTALL.zh.md
  T005  CHANGELOG.md and CHANGELOG.zh.md
  T006  scripts/desktop.mjs
  T008  locale/, client.js, package.json
```

## Implementation Strategy

- **MVP**: Phases 1 to 3. The owner can use a marked version and go back.
- **Then**: Story 2, which is for visitors.
- **One pull request**, then the tag.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001, FR-005 | T020, T021 |
| FR-002 | T005 |
| FR-003, FR-004 | T003, T004, T007 |
| FR-006, FR-007, FR-008 | T008, T011 |
| FR-009, FR-010, FR-011, FR-012 | T009, T010, T011 |
| FR-013, FR-014 | T003, T012, T014 |
| SC-001, SC-002 | T007, T016, T020 |
| SC-003 | T014 |
| SC-004 | T017 |

## Phase 6: Convergence

- [X] T022 In `CHANGELOG.md` and `CHANGELOG.zh.md`, name the tested versions of DeepSeek Harness, macOS, and Windows in the entry for 0.5.0, because the table in the README changes with the next version, and add a rule for it to `test/release.test.js` per FR-002 (partial) — done on 2026-12-24
- [X] T023 In `README.md`, move the sentence that parts of the page are a translation to the top of the page, as the other documents have it per Constitution V and FR-013 (partial) — done on 2026-12-24
