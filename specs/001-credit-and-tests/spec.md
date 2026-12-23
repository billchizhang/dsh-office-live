# Feature Specification: Credit, Licence, and Tests on Two Platforms

**Feature Branch**: `001-credit-and-tests`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Nothing. This is step 1 of the plan.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 1 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR): the fork names its author, and the tests run on Windows and macOS.

## Clarifications

### Session 2026-12-23

- Q: Should the project rules, the six specs, and `CLAUDE.md` be published in the public repository? → A: Yes, with no details about the computer of the owner. The Spec Kit tool files stay out of the repository.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A reader knows whose work this is (Priority: P1)

A person opens the page of the fork. Before they scroll, they see that the project is based on DSH Office Live by jtliu0416, with a link to it. They also see what the fork offers today and what it does not offer yet.

**Why this priority**: Credit is a condition of the licence and a matter of fairness. It must be right before the fork adds anything of its own.

**Independent Test**: Open the README of the fork in a browser with no other knowledge, and answer: who wrote the base, where is it, and does this fork run on a Mac today?

**Acceptance Scenarios**:

1. **Given** the page of the fork, **When** a person opens it, **Then** the text "Based on DSH Office Live by jtliu0416" with a link to the first project is visible before they scroll.
2. **Given** the README, **When** a person looks for macOS, English, or the review of agent changes, **Then** the README says that these are planned and are not available yet.
3. **Given** the README, **When** a person follows the download link of version 0.4.0, **Then** the text has already told them that this package is a release of the first author.

---

### User Story 2 - A contributor gets a test result for both platforms (Priority: P1)

A contributor opens a pull request. Without an action of their own, they get one test result for Windows from GitHub. The owner adds the result for macOS from their own Mac before the merge.

**Why this priority**: All later steps change code that must work on both systems. Without both results, a fault of one system can reach the main branch.

**Independent Test**: Break one test on purpose, see the run on GitHub and the run on the Mac fail, correct it, and see both pass.

**Acceptance Scenarios**:

1. **Given** the present code, **When** the tests run, **Then** all 24 present tests pass on Windows and on macOS, and none is skipped.
2. **Given** a pull request with a fault that shows only on macOS, **When** the tests run, **Then** the run on the Mac fails, the Windows result passes, and the pull request is not merged.
3. **Given** a contributor with no key and no editor, **When** they run the tests on their own Mac or Windows computer, **Then** the tests run in full.

---

### User Story 3 - A person who reuses the code finds the licence facts (Priority: P2)

A person wants to reuse or pass on the code. They find the licence, the notices of all authors, and which files the fork changed.

**Why this priority**: The Apache-2.0 licence asks for this in each copy. It is cheap to keep right from the first change and costly to rebuild later.

**Independent Test**: Compare the fork with version 0.4.0 of the first author, and find a statement of change for each file that is different.

**Acceptance Scenarios**:

1. **Given** the fork, **When** the licence file is compared with the one of the first author, **Then** they are identical.
2. **Given** a file of the first author that the fork changed, **When** a person opens it, **Then** its top has one line with the year and the name of the fork.
3. **Given** a pull request that changes a file of the first author with no such line, **When** the checks run, **Then** they fail and name the file.
4. **Given** a new copy of the repository, **When** a contributor looks for the rules of the project, **Then** they find the constitution, the specs, and `CLAUDE.md`, and the contributor guide says how to get the tool that made them.

### Edge Cases

- A changed file cannot hold a comment, for example a JSON file: `NOTICE` names it in place of the line.
- A change is undone, so that the file is identical to the first author's again: the line goes away with the change, and the check passes.
- The first author publishes a new version and the fork takes it: the check compares with the version that the fork is based on, not with a fixed old one.
- The page of the fork is read in Chinese until step 3: the credit is in English and in Chinese.
- The hosted macOS test computer is not available for a time: the result shows as missing, not as passed.
- A contributor cannot open the design plan, because it is private: the decisions that matter are in the `decisions.md` files.

## Requirements *(mandatory)*

### Functional Requirements

**README and credit**

- **FR-001**: The README MUST show "Based on DSH Office Live by jtliu0416", with a link to the first project, above all other content except the title. The text MUST be in English and in Chinese.
- **FR-002**: The README MUST say that this is a fork, that its functions are the same as version 0.4.0 today, and that macOS, English, and the review of agent changes are planned.
- **FR-003**: The README MUST say that the fork has source code only, that the version 0.4.0 packages come from the first author, and that reports about them go to the first author. It MUST NOT send a problem of the fork to the first author. Until spec 003 is done, each text that the fork adds to a document of the first author MUST be in English and in Chinese. The project rules of FR-016 are in English only.

**Licence**

- **FR-004**: `LICENSE` MUST stay identical to the file of the first author.
- **FR-005**: `NOTICE` MUST keep each present line for the first author, GenOffice, KnowWork, and DeepSeek Harness. Below them it MUST have the lines of the fork: its name, "Copyright 2026 billchizhang", the licence, and the statement that the fork changed the work. These lines MUST NOT read as a change of the licence.
- **FR-006**: Each file of the first author that the fork changes MUST have one line at its top with the year and the name of the fork. `NOTICE` MUST name each changed file that cannot hold a comment.
- **FR-007**: An automatic check MUST fail when `LICENSE` differs, when a present line of `NOTICE` is missing, or when a changed file has no line and is not in `NOTICE`. The message MUST name the file and the rule.
- **FR-008**: The copyright line of the fork MUST claim only the changes of the fork. The Git history of the first author MUST stay as it is.
- **FR-009**: The contributor guide MUST state the rules FR-004 to FR-008 in a form that a new contributor can follow.

**Project rules in the repository**

- **FR-016**: The repository MUST contain the constitution, the six specs with their documents, and `CLAUDE.md`. They MUST NOT contain an email address, a path with a user name, an inventory of the computer of the owner, or details of another project.
- **FR-017**: The repository MUST NOT contain the files of the Spec Kit tool: its skills, scripts, templates, and settings. They have a licence and a notice of their own. The contributor guide MUST name the tool and its version and say how to get it.

**Tests**

- **FR-010**: On GitHub, the tests MUST run on Windows x64 for each pull request, for each change of the main branch, and on request. On macOS with Apple silicon, they MUST run on the Mac of the owner before each merge, from a clean copy of the last commit, and the pull request MUST name the result and the commit. They MUST NOT run on a macOS runner of GitHub (D-O19).
- **FR-011**: They MUST run on the lowest supported version of Node.js and on the current long-term version, on both systems.
- **FR-012**: The same tests MUST run on both systems. A test MUST NOT be skipped because of the system.
- **FR-013**: The test run MUST use no secret, no model, and no editor.
- **FR-014**: This step MUST NOT change a function of the plugin.
- **FR-015**: The pull request MUST remove the lines of step 1 from "Known Gaps" in the constitution.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 24 of 24 present tests pass on both systems, with none skipped.
- **SC-002**: A contributor has the Windows result within 10 minutes after they open a pull request. The macOS result is in its text before the merge.
- **SC-003**: The credit is visible without a scroll in a window of 1440 x 900.
- **SC-004**: The licence check passes on the final change, and it rejects each of three broken examples: a changed licence, a removed notice, and a changed file with no line.
- **SC-005**: The owner, with only the text of the README, finds who wrote the base and that the fork does not run on macOS yet (D-O17).
- **SC-006**: The list of files in the final change has all files of FR-016 and zero files of the Spec Kit tool, and a search finds zero private details of FR-016.

## Assumptions

- **Decision D-O7** (owner, 2026-12-23): The copyright line is "Copyright 2026 billchizhang". It is in `NOTICE` since that day.
- **Decision D-O19** (owner, 2026-12-23): Each check that needs a Mac runs on the Mac of the owner. GitHub runs only the Windows checks.
- **Decision D-O14** (owner, 2026-12-23): The project rules are public, and the Spec Kit tool files are not in the repository.
- On 2026-12-23, `LICENSE` was identical to the official text of the Apache License 2.0 and to the file of the first author.
- The owner turns on the workflows on the Actions page of the fork before the pull request. On 2026-12-23 the fork had no test run.
- The 24 tests passed on an Apple silicon Mac on 2026-12-23, with Node.js 22.14.0. That version is below the supported range, so the run is a good sign and not the proof for SC-001.
- The project name and the links in the package data change in spec 006.
- Out of scope: macOS functions of the plugin (spec 002), and English for the rest of the README (spec 003).
