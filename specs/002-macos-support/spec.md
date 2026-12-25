# Feature Specification: macOS Support

**Feature Branch**: `002-macos-support`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Spec 001 (tests on macOS). This is step 2 of the plan.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 2 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR): the panel opens, edits, and saves the three file types on an Apple silicon Mac.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Edit an Office file by hand on a Mac (Priority: P1)

A Mac user opens a Word, Excel, or PowerPoint file in the side panel of DeepSeek Harness, edits it, and saves it. The file opens in Microsoft Office as normal.

**Why this priority**: This is the function that Mac users do not have at all today. Everything else on the Mac needs it.

**Independent Test**: Open a copy of one file of each type, change it, save it, and open the result in Microsoft Office.

**Acceptance Scenarios**:

1. **Given** DeepSeek Harness with the plugin on an Apple silicon Mac, **When** the user opens a local conversation, **Then** the Office button is there.
2. **Given** a `.docx`, an `.xlsx`, and a `.pptx` file in the workspace, **When** the user opens, edits, and saves each one, **Then** the original file has the change.
3. **Given** a file that was saved in the panel, **When** the user opens it in Microsoft Office, **Then** no repair message appears.
4. **Given** an open file, **When** the user saves with the Mac shortcut (Command-S), **Then** the result is the same as with the Save button.
5. **Given** a file with older versions, **When** the user goes back to one, **Then** the panel and the file show that version.

---

### User Story 2 - The agent edits the same file on a Mac (Priority: P1)

A Mac user asks the agent for a change of the open file, in the conversation or with a quick edit. The change appears in the panel and in the file, as it does on Windows.

**Why this priority**: Work with the agent on one file is the purpose of the plugin.

**Independent Test**: With one open file of each type, ask for one change in the conversation and one quick edit.

**Acceptance Scenarios**:

1. **Given** an open file, **When** the user asks the agent for a change, **Then** the change is in the panel and in the saved file.
2. **Given** a selection, **When** the user starts a quick edit, **Then** only the selection changes.
3. **Given** a change by the agent in Word, **When** the user looks at it, **Then** it is a tracked change with the author name of the agent.

---

### User Story 3 - The files of the user stay safe on a Mac (Priority: P1)

A Mac user can trust the plugin with a private file and with a file whose name has an accent.

**Why this priority**: A private file that other users of the computer can read after a save is a data leak that nobody sees.

**Independent Test**: Save a file that only its owner can read, and compare its access rights before and after. Repeat with a file named `Résumé.docx`.

**Acceptance Scenarios**:

1. **Given** a file that only its owner can read, **When** the plugin saves it or goes back to an older version, **Then** only its owner can read it.
2. **Given** a file name with an accent or another special character, **When** the user opens it, edits it, and asks the agent for a change, **Then** the plugin finds the same file each time.
3. **Given** a link in the workspace that points outside it, **When** the user or the agent opens it, **Then** the plugin refuses it, as on Windows.

---

### User Story 4 - The plugin behaves as a part of the app (Priority: P2)

A Mac user sees one app. The editor engine shows no Dock icon, no window, and no keychain question, and it stops with DeepSeek Harness.

**Why this priority**: A second icon or a password question looks like a fault or an attack, and a process that stays uses memory.

**Independent Test**: Look at the Dock and the process list before, during, and after a session.

**Acceptance Scenarios**:

1. **Given** an open file, **When** the user looks at the Dock, **Then** there is no second program.
2. **Given** a first start of the engine, **When** it starts, **Then** macOS asks no keychain or permission question on its behalf.
3. **Given** an open file, **When** the user quits DeepSeek Harness, **Then** no editor process stays.

---

### User Story 5 - A developer installs and removes the plugin from source on a Mac (Priority: P2)

A developer follows the guide on a clean Mac, builds the engine, connects the plugin to DeepSeek Harness, and can remove it again.

**Why this priority**: The fork has source code only (D-O10), so this is the way to use the plugin on a Mac.

**Independent Test**: On a Mac with no earlier build, follow the guide word for word.

**Acceptance Scenarios**:

1. **Given** an Apple silicon Mac with the tools that the guide lists, **When** the developer follows the guide, **Then** the engine builds, its check passes, and the Office button appears after a restart.
2. **Given** a missing tool, **When** the developer starts the build, **Then** the message names the tool and how to get it, before a long download starts.
3. **Given** an installed plugin, **When** the developer removes it, **Then** other plugins, workspace files, and older versions stay.

### Edge Cases

- An Intel Mac: the build stops at the start and says that Apple silicon is needed.
- The same name exists as one character and as two (`é`): the plugin treats both as the same file only when macOS does.
- Two names that differ only in upper and lower case: the plugin follows the disk of the user.
- The file has Finder tags or comments: they stay after a save and after a version change.
- The file is read-only, or the folder permits no new file: the save fails with a clear message, and the draft stays.
- DeepSeek Harness stops with a fault: an engine that stays from before does not block the next start and does not change a file.
- The version of DeepSeek Harness on the Mac is different from the tested one: the interfaces of the panel are checked first, and the README names the version.

## Requirements *(mandatory)*

### Functional Requirements

**Functions on the Mac**

- **FR-001**: On macOS with Apple silicon, users MUST be able to open, edit, save, and go back to an older version for `.docx`, `.xlsx`, and `.pptx`.
- **FR-002**: All present functions of version 0.4.0 MUST work on macOS: conversation tools, quick edits, templates, version history, and the choices after a conflict. A function that cannot work on macOS needs a decision of the owner and a line in the README.
- **FR-003**: The engine MUST be the same GenOffice version with the same five patches as on Windows.
- **FR-004**: The engine MUST show no window, Dock icon, or keychain question, and it MUST stop when DeepSeek Harness quits.

**Safety of files, on both systems**

- **FR-005**: After a save, a file MUST have the same access rights as before. No person gets access that they did not have. The drafts, older versions, and templates in the data folder of the plugin MUST be readable only by the user.
- **FR-006**: The plugin MUST find a file by its name for each valid form in which the system can store that name.
- **FR-007**: The rule that a path stays in the workspace MUST hold on macOS, with links, letter case, and special characters.

**Build and installation from source**

- **FR-008**: The build, the check, the installation, and the removal MUST work on macOS with the same commands as on Windows.
- **FR-009**: The build MUST stop with a clear message on a system that is not supported and when a tool is missing.
- **FR-010**: The installation MUST make a backup of the settings of DeepSeek Harness and MUST keep other plugins and their order.
- **FR-011**: Windows x64 MUST keep all its functions, commands, and saved data.
- **FR-012**: All differences between the systems MUST be in one place, as Principle VII of the constitution asks.

**README, documents, and licence**

- **FR-013**: The README MUST list macOS with Apple silicon as supported from source, with the tested versions of macOS and DeepSeek Harness. It MUST say that there is no ready package for the Mac and that Intel Macs are not supported.
- **FR-014**: The installation guide MUST have a section for the Mac: the tools, the disk space, each command, the update, the removal, and where the data is. Its clone command, and the one in the README, MUST lead to the fork.
- **FR-015**: The rules of spec 001 for the licence MUST hold for each changed file. `NOTICE` MUST name each third-party part that only the Mac build contains.
- **FR-016**: The macOS work MUST be in separate commits, apart from work that is only for the fork, so that the owner can offer it to the first author (D-O9).
- **FR-017**: The pull request MUST remove the lines of step 2 from "Known Gaps" in the constitution.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner completes all seven points of the section "Test on the Mac" of the plan on their own Mac, with no failed point.
- **SC-002**: Files of all three types that were saved on the Mac open in Microsoft Office with no repair message, in 100% of the tests.
- **SC-003**: Access rights are the same before and after in 100% of the saves and version changes.
- **SC-004**: An agent with no knowledge of the project gets from a clean copy to an open document with only the steps in the guide.
- **SC-005**: No editor process is left after 10 of 10 normal quits.
- **SC-006**: All tests pass on both systems, and the engine check passes on Windows after the change.

## Assumptions

- **Decision D-O4** (owner, 2026-12-23): Only Apple silicon is supported, and no Intel Mac.
- The version of GenOffice does not change (decision D-O6 of 2026-12-23).
- The owner looks up the version of DeepSeek Harness on the Mac before the work starts. The first author tested the plugin on 0.3.0-rc.4.
- The Mac of the owner has Microsoft Office for scenario 3 of story 1.
- **Decision D-O15** (owner, 2026-12-23): The check of the real editor on Windows is done on the Windows x64 computer of the owner, before the pull request opens. The agent does it through a session that the owner starts there (D-O22).
- A build from source on the same Mac needs no Apple certificate.
- The agent performs the build, the checks, and the tests that it can reach on the Mac. The owner performs SC-001, because it is the acceptance of the owner.
- Out of scope: a package or an Apple signature (D-O10), Intel Macs, and a new language (spec 003).
