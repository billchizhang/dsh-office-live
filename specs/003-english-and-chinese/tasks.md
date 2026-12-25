# Tasks: English and Chinese

**Input**: Design documents from `/specs/003-english-and-chinese/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md). Specs 001 and 002 are merged.

**Tests**: Included. FR-012, SC-003, SC-004, and SC-006 ask for them.

**Organization**: One phase for each user story. Stories 1 and 2 are two sides of the same change: what is new in English, and
what stays in Chinese.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run at the same time as the other [P] tasks of its phase (different files, no open dependency)
- **[Story]**: The user story of the task
- **(owner)**: Only the owner can do it, or it needs their permission first

**Rules for all tasks**: No function changes apart from its texts. Each Chinese text keeps its meaning. No text of a document, a
field of a template, or a name of a sheet is ever translated (FR-007). Each changed file of the first author has the line about the
change. Language work and texts that are only for the fork are in separate commits (FR-019).

---

## Phase 1: Setup

- [X] T001 In the repository root, create the branch `003-english-and-chinese` from `main` after spec 002 is merged, and run `npm test` with Node.js 24. **Done** 2026-12-24. The work was done on local branches first, and its content came onto `main` in clean commits
- [X] T002 Make a list of all Chinese texts with their file and line in a temporary file outside the repository, from `client.js`, `host/`, `scripts/`, `locale/`, `package.json`, and `test/`. The plan counted 269. It is the list to compare with at the end (SC-001)

---

## Phase 2: Foundational

**Purpose**: Dictionaries, their tests, and the proof of the present Chinese behavior

- [X] T003 Write a small stand-in for `window.__ModuleLoader__.load` and React in `test/panel.js`, so that a test can load `client.js` and reach `canPolish` and `quickText`. No behavior of `client.js` changes
- [X] T004 In `test/requests.test.js`, write down the present result for at least 20 Chinese requests with the present code. Together they have each path (quick edit, local change, conversation) for each file type at least once. All pass before any other change (SC-003) (depends on T003)
- [X] T005 [P] Write `test/texts.test.js` with the rules of [contracts/texts.md](contracts/texts.md): the same keys and values in each language, no empty text, no key without a use, no use without a key, and no Chinese character outside the permitted places. It looks at `client.js`, `package.json`, `cordis.patch.yml`, `host/`, `scripts/`, `locale/`, `test/`, and the `.cmd` file in the root. Run it and see it fail (FR-012)
- [X] T006 [P] Create `host/texts.js` with `say`, `count`, `Fault`, `explain`, and `languageOf`, and the empty dictionaries `host/texts/en.js` and `host/texts/zh.js` ([contracts/texts.md](contracts/texts.md), FR-013)

**Checkpoint**: The present behavior is fixed in tests, and the dictionaries have a place.

---

## Phase 3: User Story 1 - Use the panel in English (Priority: P1) 🎯 MVP

**Goal**: The panel, its messages, and the editor follow the language of DeepSeek Harness.

**Independent Test**: With DeepSeek Harness in English, do the first-use tasks, cause one conflict and one error, and look for a
Chinese text.

- [X] T007 [P] [US1] Move the texts of `host/files.js`, `host/history.js`, and `host/templates.js` to keys with `Fault`, with both languages in `host/texts/en.js` and `host/texts/zh.js`. The name of a copy is `-copy-` or `-副本-`. The lists of files and templates sort by the language of the request in place of `zh-CN` (FR-005) (depends on T006)
- [X] T008 [US1] Move the texts of `host/quick.js`, `host/polish.js`, and `host/runtime.js` to keys in the same way (depends on T007)
- [X] T009 [US1] In `host/index.js`, read the header `X-Office-Language`, and answer with `error` in this language and `key`, as in [contracts/language-of-a-request.md](contracts/language-of-a-request.md) (FR-003). Add tests for English, Chinese, a missing header, and an unknown language to `test/collaboration.test.js` (depends on T008)
- [X] T010 [US1] In `client.js`, add the block of texts for each language, register them with the service `locale` inside `ctx.effect`, use `bind` for each text, follow a change of the language, and send the header with each request, also with an upload of a template. The dates in the version list use this language in place of `zh-CN` (FR-001, FR-002, FR-005) (depends on T009)
- [X] T011 [US1] In `scripts/dsh-selection.ts` and `scripts/desktop-engine.mjs`, send the keys of [contracts/language-of-a-request.md](contracts/language-of-a-request.md) in place of Chinese sentences, and show their texts in `client.js` (depends on T010)
- [X] T012 [US1] In `host/runtime.js`, start the editor with `GENOFFICE_LANG` in the language of the request and with the same language in `--lang` in place of `zh-CN`, set the author name of the user to "Me" or "我" (R10 in [research.md](research.md)), and send `home:set-language` when a file opens in a different one. A fault of this step does not stop the opening (FR-004) (depends on T009)
- [X] T013 [P] [US1] Correct the title and the description in `locale/en.json`, and put the description in `package.json` in English and in Chinese into its one field (FR-001)
- [X] T014 [US1] Run `npm run setup` and do parts 3 and 5 of [quickstart.md](quickstart.md) in English: proof point L1 (no edit is lost), L2 (menus of the three editors), and L3 (long texts in a panel of 320 pixels). If L1 fails, change the language only when no file is open (depends on T010 to T012)

**Checkpoint**: A person who reads no Chinese can use the panel.

---

## Phase 4: User Story 2 - Nothing is lost in Chinese (Priority: P1)

**Goal**: A present user sees the same panel as before.

**Independent Test**: Compare the Chinese texts before and after.

- [X] T015 [US2] Compare each Chinese text in `client.js` and `host/texts/zh.js` with the list of T002: the same meaning, and none is missing
- [X] T016 [US2] Do part 4 of [quickstart.md](quickstart.md) in Chinese, and set DeepSeek Harness to a third language: the panel is in English (FR-002). **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS 27.2.1 (Apple silicon), with the state of version 0.5.0: open, edit, save, return to an older version, the form for a template, a conflict, and a link that leaves the workspace, all in Chinese, and the menus of the three editors. With an open conflict and a sentence that was not saved, the change to French showed the panel in English at once, and the sentence stayed. A script compared the texts with 0.4.0: each Chinese text that a user saw there is still there word for word. Only the instructions for the agent and for the quick edit are English now, as T022 says
- [X] T017 [US2] Check in `test/collaboration.test.js` that older versions and copies with Chinese names still open and restore, and that the author name `DSH (AI)` is the same in both languages (FR-006)

---

## Phase 5: User Story 3 - Ask for a quick edit in English (Priority: P2)

**Goal**: A short English request takes the same path as the Chinese one.

**Independent Test**: Run a fixed list of requests and compare the path of each one.

- [X] T018 [US3] Add at least 20 English requests and the mixed ones to `test/requests.test.js`, with each start word and each kind of stop word of [contracts/quick-edit-words.md](contracts/quick-edit-words.md) at least once. Run it and see it fail (SC-004)
- [X] T019 [US3] In `client.js` and `host/quick.js`, put the words into one table for each language, check a request against all languages, and let a stop word in any language win (FR-011). T004 and T018 pass
- [X] T020 [US3] Make the instruction for the model in `host/polish.js` and `host/quick.js` one English version that keeps the language of the selected text unless the user asks for a translation (FR-009), and correct `test/polish.test.js`

---

## Phase 6: User Story 4 - The agent works in the language of the user (Priority: P2)

**Goal**: One English version of the tool texts, with no loss for Chinese requests.

**Independent Test**: The same 6 tasks in English and in Chinese with a real model.

- [X] T021 [US4] (owner) Ask the owner for permission to use their model account. Then run the 6 tasks of part 6 of [quickstart.md](quickstart.md) in Chinese with the present texts, and note the results as the state from before. **Done** 2026-12-24 in DeepSeek Harness 0.3.0-rc.4 on macOS (Apple silicon) with the real model DeepSeek-V4.1-Flash: 6 of 6 are correct, and all answers are in Chinese
- [X] T022 [US4] Write the names, descriptions, results, and errors for the agent in `host/tools.js`, and the skill and the rules in `host/strategy.js`, in English, with the sentence to answer in the language of the user (FR-009, FR-010). Correct `test/office.test.js` (depends on T021)
- [X] T023 [US4] Run the 6 tasks in English and in Chinese as in part 6 of [quickstart.md](quickstart.md): 12 of 12 are correct, and each answer is in the language of the request (proof point L4, SC-005) (depends on T022). **Done** 2026-12-24 with the same app, system, and model as T021: 12 of 12 are correct, and each answer is in the language of the request. In the English run, the agent changed the height of the text box on slide 1 and not its text; the request allows both. It needed 3 tries for the title of slide 2, so the rule for PowerPoint now shows the form of the call. The Chinese run, after this change, needed 1

---

## Phase 7: User Story 5 - Read the documentation in English or Chinese (Priority: P2)

**Goal**: All documents in English, with the Chinese text of the first author next to them.

**Independent Test**: Follow the installation guide in each language.

- [X] T024 [US5] In one commit, move `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/INSTALL.md`, and `docs/OFFLINE.txt` with `git mv` to their names with `.zh.`, and rename `启动 DSH Office.cmd` to `Start DSH Office.cmd`, with its name in `docs/INSTALL.zh.md` (FR-008, FR-014). Its content has no Chinese text and does not change. **Done** 2026-12-24: the first commit of the pull request only moves these six files
- [X] T025 [P] [US5] Write `README.md` in English with the credit and the link to `README.zh.md` at the top, and bring `README.zh.md` up to date with the same facts (FR-014, FR-017). Correct the block of spec 001 that says that English is planned. Each translation says that it is one (FR-018) (depends on T024)
- [X] T026 [P] [US5] Write `docs/INSTALL.md` and `docs/OFFLINE.txt` in English, and bring `docs/INSTALL.zh.md` up to date. Texts in two languages from specs 001 and 002 are divided between both files, and each translation says that it is one (FR-015, FR-018) (depends on T024)
- [X] T027 [P] [US5] Write `CONTRIBUTING.md` and `CHANGELOG.md` in English, with a section on how to add a text and a language. Each translation says that it is one (FR-013, FR-016, FR-018) (depends on T024)
- [X] T028 [P] [US5] Put the messages of all commands in `scripts/` into `host/texts/en.js` and `host/texts/zh.js`, with the language of the system and English as the fallback (R8 in [research.md](research.md), FR-008). The steps of `scripts/package-win.mjs` and `scripts/offline.mjs` do not change, and the list of files for the package gets the new files
- [X] T029 [P] [US5] Give all tests in `test/` English names. Chinese example content stays (FR-016)
- [X] T030 [US5] Follow `docs/INSTALL.md` and `docs/INSTALL.zh.md` word for word, and check that `git log --follow README.zh.md` shows the commits of the first author (depends on T025 to T028). Done 2026-12-23 on the Mac in a new copy with a made-up profile, in both languages: setup, check (28 tools), connect, and remove. The Windows part waits for T038

---

## Phase 8: Polish and Proof

- [X] T031 [P] Correct `CLAUDE.md`: the language of the texts, the dictionaries, the new names of files, and the example of a test name (FR-020)
- [X] T032 [P] Remove the line of step 3 from "Known Gaps" in `.specify/memory/constitution.md` and set its next patch version (FR-020)
- [X] T033 [P] Name in `NOTICE` each changed or renamed file that cannot hold a comment, such as `locale/en.json` and `locale/zh.json` (FR-018)
- [X] T034 Run `npm test` and `npm run check:licence` in the repository root. Compare with the list of T002: no Chinese text outside the permitted places (SC-001). Delete one line of `host/texts/zh.js` in a scratch copy and see the test fail (SC-006)
- [X] T035 Check the order of the commits in the repository root: language work apart from texts that are only for the fork (FR-019). **Done** 2026-12-24: the first two commits have the general language work. The third one has the documents and the rules of the fork
- [X] T036 In a scratch copy of the repository, break each rule one time and see its test fail: a request from a foreign origin with the header `X-Office-Language`, a model reply with the wrong count of lines after the change of `host/polish.js` and `host/quick.js`, and a formula from a model reply. Add a test to `test/collaboration.test.js` or `test/polish.test.js` where none fails (constitution, Principle VIII)
- [X] T037 (owner) Ask the owner for permission to commit and to push the branch. Then run the checks of [the test contract](../001-credit-and-tests/contracts/ci.md) for this commit on the Mac and on the Windows x64 computer of the owner (D-O21). **Done** 2026-12-25 for commit `10be7fa`, which has this change: on the Mac 561 of 561 tests with Node.js 22.19.0 and 24.22.3, and on Windows 11 x64: 561 tests with Node.js 22.19.0 and 24.24.0, 555 pass and 6 always skip there. The licence check has no finding on both. The results are in pull request #8
- [X] T038 (owner) Before the pull request, run parts 2, 3, and 5 of [quickstart.md](quickstart.md) from the pushed branch on the Windows x64 computer of the owner. The agent works there through a session that the owner starts (D-O22). **Done** 2026-12-25, after the pull request and not before it: parts 3 and 5 pass on `main` (`0950092`) in DeepSeek Harness 0.3.0-rc.4 on Windows 11 x64, with an editor from `npm run setup`
- [X] T039 (owner) Do part 3 of [quickstart.md](quickstart.md) on the Mac with DeepSeek Harness in English and look for a Chinese text (SC-002, D-O17), and read the new Chinese texts. If the owner does not read Chinese, the pull request says that no person checked them. **Done** The owner confirmed this on 2026-12-25, with the new Chinese texts
- [X] T040 Write the text of the pull request in a temporary file outside the repository: what changed; the results of T014, T023, T034, and T036 to T039 with the versions of DeepSeek Harness and the systems, each one marked as real model, stand-in, or direct call; the Sync Impact Report for `.specify/memory/constitution.md`; and what did not run. **Done** 2026-12-24
- [X] T041 (owner) Ask the owner for permission to open the pull request with `gh pr create --repo billchizhang/dsh-office-live`. The owner decides on the merge and on the offer to the first author (D-O9). **Done** 2026-12-24: the owner told the agent to merge all branches into `main` of the fork. The checks on Windows did not run before the merge and stay open

---

## Dependencies & Execution Order

- **Phase 2** blocks all stories. T004 must pass with the old code before T010 and T019.
- **Story 1** first. **Story 2** checks it. **Story 3** needs T010, because both change `client.js`.
- **Story 4** needs only Phase 2. T021 must run before T022, because the old texts are gone after it.
- **Story 5** can start with T024 after Phase 2, but no other task changes these documents until T024 is done.

## Parallel Example

```text
At the same time, after Phase 2:
  T007 to T012   host part and panel
  T021 to T023   host/tools.js, host/strategy.js
  T024 to T029   documents, scripts, test names (T029 after the other changes of test/)
```

## Implementation Strategy

- **MVP**: Phases 1 to 4. The panel works in English, and nothing is lost in Chinese.
- **Then**: Stories 3 and 4, then the documents.
- **One pull request** for the full spec.

## Coverage

| Requirement | Tasks |
| --- | --- |
| FR-001, FR-002, FR-003, FR-004, FR-005 | T007 to T014, T016 |
| FR-006, FR-007 | T014, T017 |
| FR-008 | T024, T028 |
| FR-009, FR-010 | T020, T022, T023 |
| FR-011 | T018, T019 |
| FR-012, FR-013 | T005, T006, T027 |
| FR-014, FR-015, FR-016, FR-017, FR-018 | T024 to T030, T033 |
| FR-019, FR-020 | T031, T032, T035, T040 |
| SC-001, SC-006 | T002, T034 |
| SC-002 | T014, T038, T039 |
| SC-003, SC-004 | T004, T018, T019 |
| SC-005 | T021, T023 |
