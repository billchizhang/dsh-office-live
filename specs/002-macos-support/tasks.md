# Tasks: macOS Support

**Input**: Design documents from `/specs/002-macos-support/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md). Spec 001 is merged.

**Tests**: Included. SC-003 and SC-006 ask for tests on both systems.

**Organization**: One phase for each user story. Stories 1, 2, and 4 need the built editor. Story 3 does not.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: The same tests run on both systems, and none is skipped because of the system (spec 001, FR-012). A
test that needs a tool of the system takes it from a small helper with a form for each system. Each changed file of the first
author has the line about the change. General macOS work and texts that are only for the fork are in separate commits (FR-016).
Each new message for a user is in English and in Chinese, one below the other, until spec 003 makes the dictionaries.
All documents are made up.

---

## Phase 1: Setup

**Purpose**: Branch, tools, and a safe profile

- [X] T001 In the repository root, create the branch `002-macos-support` from `main` after spec 001 is merged, and run `npm ci --ignore-scripts` and `npm test` with Node.js 24. **Done** 2026-12-23: the branch is merged with pull request #2
- [X] T002 (owner) Ask the owner for permission to install Rust on the Mac, and install it. Then note the versions of macOS, Node.js, Git, the command line tools of Xcode, and Rust for `docs/INSTALL.md`
- [X] T003 Make a test profile outside the repository for `DSH_HOME`, with the form that `scripts/desktop.mjs` expects, so that no check touches the real profile of the owner

---

## Phase 2: Foundational

**Purpose**: One place for all differences, and a built editor on the Mac

- [X] T004 Write `test/platform.test.js` for the parts of [contracts/platform.md](contracts/platform.md) that need no file rights: the program and the file list for `win32-x64` and for `darwin-arm64`, the temporary folder, `linkType`, the message for an Intel Mac and for Linux, and a search that fails when another file in `host/`, `client.js`, or a common script reads `process.platform` or `process.arch` or has `.exe` or `.cmd` in its code. Run it and see it fail
- [X] T005 Create `host/platform.js` with `platform`, `assertSupported`, `enginePaths`, `engineFiles`, `engineEnv`, `missingTools`, and `linkType`, with the values in [data-model.md](data-model.md). Each function also takes the value of the other system, for the tests (FR-012)
- [X] T006 [P] Use `enginePaths` and `engineEnv` in `host/runtime.js` in place of `electron.exe`, `TEMP`, and `TMP`. The behavior on Windows stays (depends on T005)
- [X] T007 [P] Use `engineFiles` in `scripts/engine-files.mjs` in place of the fixed list, and use `linkType` in `scripts/desktop.mjs` (depends on T005)
- [X] T008 In `scripts/setup.mjs`, call `assertSupported` and `missingTools` before each download, use the settings for Git and the check for a complete installation from `host/platform.js`, and keep the commit and the five patches of `scripts/upstream.json` as they are (FR-003, FR-009) (depends on T005)
- [X] T009 Run `npm run setup` on the Mac, then `npm run check` with the test profile (proof point P1). Note the time and the disk space for `docs/INSTALL.md`. Stop and tell the owner if one of the patches in `scripts/upstream.json` does not work on macOS (depends on T002, T008)
- [X] T010 (owner) Ask the owner to quit DeepSeek Harness and for permission to connect the plugin to their profile. If the version of DeepSeek Harness is not 0.3.0-rc.4, first compare the services and slots that `host/index.js` and `client.js` use with that version. Then run `npm run desktop` and check the backup, the order of the other plugins, and a second run with no change (FR-010) in `~/.dsh/profiles/desktop/package.json` (depends on T009)

**Checkpoint**: The Office button is in a local conversation on the Mac.

---

## Phase 3: User Story 1 - Edit an Office file by hand on a Mac (Priority: P1) 🎯 MVP

**Goal**: Open, edit, save, and go back to an older version, for all three file types.

**Independent Test**: Open a copy of one file of each type, change it, save it, and open the result in Microsoft Office.

- [X] T011 [US1] With the built editor, open, edit, and save one made-up file of each type, and go back to an older version of each one, as in part 3 of [quickstart.md](quickstart.md) (FR-001)
- [X] T012 [US1] Save with Command-S in each of the three editors (proof point P6). If the panel gets no message, send the shortcut through `client.js`
- [X] T013 [US1] Open each saved file in Microsoft Office and look for a repair message (proof point P5, SC-002), and look at a document with English and Chinese text (proof point P7). Write a limit of the fonts into `README.md` if there is one. **Done** 2026-12-24 with Microsoft Word and Excel 16.118 and PowerPoint 16.115.3 for Mac: 12 files opened with no repair message, saved by the editor, by the agent, and from a template. Chinese and English text in one paragraph shows right. No limit of the fonts was found
- [X] T014 [US1] Check the choices after a conflict with each of the three answers, and a template with fields, as part 3 of [quickstart.md](quickstart.md) says (FR-002)

**Checkpoint**: A Mac user can edit by hand.

---

## Phase 4: User Story 2 - The agent edits the same file on a Mac (Priority: P1)

**Goal**: Conversation tools and quick edits work as on Windows.

**Independent Test**: With one open file of each type, ask for one change in the conversation and one quick edit.

- [X] T015 [US2] Check the tools of `host/tools.js` with direct calls for each file type, also for a file that is not open, and check that a change in Word is a tracked change of `DSH (AI)`
- [X] T016 [US2] (owner) Ask the owner for permission to use their model account. Then ask for one change and one quick edit for each file type in DeepSeek Harness, as in part 3 of [quickstart.md](quickstart.md). Note the model and the version. **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon) with the real model DeepSeek-V4.1-Flash, with the state of version 0.5.0, which contains this work: changes in the conversation and one quick edit for Word, Excel, and PowerPoint are correct

**Checkpoint**: All functions of version 0.4.0 were used on the Mac (FR-002).

---

## Phase 5: User Story 3 - The files of the user stay safe on a Mac (Priority: P1)

**Goal**: A save keeps the access rights, and a name with an accent is always the same file.

**Independent Test**: Compare the rights of a file with mode `600` before and after a save and a version change. Repeat with
`Résumé.docx`.

### Tests for User Story 3

- [X] T017 [US3] In `test/platform.test.js`, add tests that read the rights before and after a save, a version change, and a saved copy: a private file; an own entry in the access list; Finder tags on macOS. A helper in the same file sets and reads the rights with the tool of the system (`chmod` and `ls -le`, or `icacls`). Add a read-only file and a folder that permits no new file: a clear message, and the original and the draft stay. Add a test that the data folder of the plugin is only for the user on macOS, also when it exists with wider rights. Run it and see it fail (FR-005)
- [X] T018 [US3] In `test/platform.test.js`, add tests for names: `Résumé.docx` in both Unicode forms, a different letter case on the disk of the system, two open files that both fit, and a link that leaves the workspace. Run it and see the new rules fail (FR-006, FR-007)

### Implementation for User Story 3

- [X] T019 [US3] Add `sibling(file, temp)` to `host/platform.js`: `/bin/cp -p` on macOS and `icacls` with save and restore on Windows, with no shell. It fails if it cannot keep the rights, and never makes a file that more people can read (R1 in [research.md](research.md)) (depends on T005, T017)
- [X] T020 [US3] Use `sibling` in the save function of `host/files.js`, with the seven steps of "Save" in [data-model.md](data-model.md) in this order. In `host/index.js`, make the data folder with the mode `700` on macOS and correct a folder that has wider rights (B-002-4) (depends on T019)
- [X] T021 [US3] Add `sameName(a, b)` to `host/platform.js`, and use it in `resolveTarget` and in the comparison of draft paths in `host/files.js`: an exact match wins, then a single match in one Unicode form (depends on T018)
- [X] T022 [US3] Repeat part 4 of [quickstart.md](quickstart.md) with the real editor: `600` after a save and after a version change (SC-003) (depends on T009, T020)

**Checkpoint**: `npm test` passes on the Mac, with none skipped.

---

## Phase 6: User Story 4 - The plugin behaves as a part of the app (Priority: P2)

**Goal**: One app in the Dock, no question, and no process that stays.

**Independent Test**: Look at the Dock and the process list before, during, and after a session.

- [X] T023 [US4] In `host/runtime.js`, stop the editor by force when it still runs 3 seconds after the normal stop signal. Add a test with a small program that ignores the signal to `test/office.test.js`
- [X] T024 [US4] Look at the first start and the next starts of the editor: no Dock icon and no window (proof point P2), and no question of macOS (proof point P3). If macOS asks, add `--use-mock-keychain` in `host/runtime.js` for macOS. An engine change goes to the owner (FR-004). **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon): macOS lists the editor as a program without a Dock icon, and no window of it showed. The log of macOS has no question about a permission and no window of the keychain at five starts that were looked at. No switch is needed
- [X] T025 [US4] Quit DeepSeek Harness 10 times with an open file and look for a process from `.local/gen` after each one (proof point P4, SC-005). Stop DeepSeek Harness by force one time: the next start works, and no original file changes. **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon), with the state of version 0.5.0: 10 of 10 normal quits left no process, two of them while the agent worked. After one forced stop with a change of the agent in review, no process was left, no original changed, and the next start showed the review again

---

## Phase 7: User Story 5 - A developer installs and removes the plugin from source on a Mac (Priority: P2)

**Goal**: The guide alone is enough.

**Independent Test**: On a clean copy with no earlier build, follow the guide word for word.

- [X] T026 [US5] Test the messages of `scripts/setup.mjs`: a missing tool is named with a command to get it, all missing tools are in one message, and no download starts (FR-009). Hide each tool with an own `PATH`
- [X] T027 [US5] Add the section for the Mac to `docs/INSTALL.md` in both languages: tools, disk space from T009, each command, update, removal, and where the data is. The clone command there and in `README.md` leads to `https://github.com/billchizhang/dsh-office-live.git`, because the repository of the first author does not run on a Mac (FR-008, FR-014)
- [X] T028 [US5] Follow `docs/INSTALL.md` from a clean copy of the repository with an agent that has no knowledge of the project, up to an open document (SC-004). Each missing step goes into the guide
- [X] T029 [US5] Run `npm run remove:desktop` with the test profile: other plugins, older versions, templates, and the files of the workspace stay. Compare the lists in the data folder of `DSH_HOME` before and after

---

## Phase 8: Polish and Proof

- [X] T030 [P] In `README.md`, list macOS with Apple silicon as supported from source with the tested versions, correct the block of spec 001 that says "only on Windows", say that there is no package for the Mac and no support for Intel Macs, and name each limit that was found, in both languages (FR-013)
- [X] T031 [P] List the third-party parts that only the build on the Mac contains, from the lock file in `.local/gen` and its installed packages, and name them in `NOTICE` (FR-015)
- [X] T032 [P] Correct `CLAUDE.md`: the editor also runs on macOS, `host/platform.js` has all differences, and the commands work on both systems
- [X] T033 [P] Remove the two lines of step 2 from "Known Gaps" in `.specify/memory/constitution.md` and set its next patch version (FR-017)
- [X] T034 Run `npm test` and `npm run check:licence` in the repository root, and look at the order of the commits: general macOS work apart from texts for the fork (FR-016)
- [X] T035 In a scratch copy of the repository, break each rule one time and see its test in `test/platform.test.js` fail: the rights after a save, the rights of the data folder, a name in the other Unicode form, and a link that leaves the workspace. Note each result (constitution, Principle VIII)
- [x] T036 (owner) Ask the owner for permission to commit and to push the branch. Then start `.github/workflows/test.yml` for it by hand: the Windows jobs pass, with the rights test (R1 in [research.md](research.md)). Run the Mac checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for the same commit on the Mac of the owner (D-O19). Done 2026-12-23: the first Windows run failed in 4 of 70 tests, because of two faults in the tests (R1); the second run of commit `4fc0ce5` passes with both Node.js versions. Both ran on GitHub, before D-O21; T037 repeats the tests on the computer of the owner. The Mac results are in pull request #2
- [X] T037 Before the merge, run part 1 and part 5 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner: the tests, setup, check, and three files (FR-011, SC-006). The agent works there through a session that the owner starts (D-O21, D-O22). **Done** 2026-12-25, after the merge of pull request #2 and not before it: the tests of commit `10be7fa` as in T035 of spec 001, setup from a clean copy, `npm run check` with 28 tools, and three files that DeepSeek Harness 0.3.0-rc.5 opened, changed, and saved
- [X] T038 (owner) Do the seven points of part 3 of [quickstart.md](quickstart.md) on the Mac (SC-001). **Done** The owner confirmed this on 2026-12-25
- [x] T039 Write the text of the pull request in a temporary file outside the repository: what changed; the results of T035 to T038 with the versions of DeepSeek Harness and the systems, each one marked as real model, stand-in, or direct call; the Sync Impact Report for `.specify/memory/constitution.md`; and what did not run
- [x] T040 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge. Done 2026-12-23: pull request #2

---

## Dependencies & Execution Order

- **Phase 2** needs Phase 1. T004 and T005 come first; T006 and T007 can run at the same time; T008 to T010 are in order.
- **Stories 1, 2, and 4** need T010. **Story 3** needs only T005, so it can run while the editor builds. Only T022 needs the editor.
- **Story 5** needs T008 and T009. T028 comes after T027.
- **T037** can fail the choice for Windows in R1. Then `File.Replace` is the second choice, and T019 is done again for Windows. It did on 2026-12-25, but `robocopy` was the better choice (R1).

## Parallel Example

```text
At the same time, after T005:
  T006, T007, T008     host/runtime.js, scripts/engine-files.mjs and desktop.mjs, scripts/setup.mjs
  T017 to T021         test/platform.test.js, host/platform.js, host/files.js
```

## Implementation Strategy

- **MVP**: Phases 1 to 3 and story 3. A Mac version that makes private files public must not be used, so story 3 comes before the
  first use with real files.
- **Then**: Story 2, story 4, and story 5.
- **One pull request** for the full spec.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001, FR-002 | T011 to T016 |
| FR-003, FR-008, FR-009 | T007, T008, T009, T026, T027 |
| FR-004 | T023, T024, T025 |
| FR-005, FR-006, FR-007 | T017 to T022, T035 |
| FR-010 | T010, T029 |
| FR-011 | T006, T036, T037 |
| FR-012 | T004, T005 |
| FR-013, FR-014, FR-015 | T027, T030, T031 |
| FR-016, FR-017 | T033, T034, T039 |
| SC-001 | T038 |
| SC-002 | T013 |
| SC-003 | T017, T022 |
| SC-004 | T028 |
| SC-005 | T025 |
| SC-006 | T036, T037 |

## Phase 9: Convergence

- [X] T041 In `test/platform.test.js`, add a test in which another program changes the original while the temporary file is written: the save stops, the other version stays, and no temporary file is left, per data-model.md "Save" step 5 and Constitution I and VIII (partial)
- [X] T042 In `scripts/setup.mjs` and `package.json`, check the version of Node.js before the option `--use-system-ca` is used, so that an old version gets the message and not "bad option", per FR-009 (partial)
- [X] T043 In `research.md`, `data-model.md`, `plan.md`, `decisions.md`, and `contracts/platform.md` of this spec, correct what the build showed: `cp -p` alone can give wider rights, the order of the steps of `sibling`, its result, the time of a save, the match of names, and the exports `platformOf`, `privateFolder`, and `discard`, per R1 (contradicts)
- [X] T044 In `host/platform.js` and `contracts/commands.md`, give a message that is also right for a Node.js for Intel on a Mac with Apple silicon, per FR-009 (partial)
