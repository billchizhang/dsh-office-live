# Feature Specification: Review of Agent Changes in Word and Excel

**Feature Branch**: `004-word-excel-review`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Spec 003, so that new texts are in both languages from the start. This is step 4 of the plan.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 4 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR): in Word and Excel, the user sees agent changes in highlight, and keeps or discards each one. The original file waits for the decision.

## Clarifications

### Session 2026-12-23

- Q: Where does the user keep or discard a changed cell in Excel, next to the cell and in the list, or only in the list? → A: Next to the cell and in the list (D-O18).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The original file waits for the user (Priority: P1)

The agent changes a Word or Excel file. The change is in the panel, but the file in the workspace stays as it was until the user has decided.

**Why this priority**: This is the promise of the function. A highlight has little value if the unchecked change is already in the file that the user sends to a colleague.

**Independent Test**: Let the agent change a file, then save, wait for the automatic save, send a new message, and close the panel. Compare the original file with its state from before.

**Acceptance Scenarios**:

1. **Given** an open file, **When** the agent changes it, **Then** the panel shows "Review open. Original file: no change", and the original file has the same bytes as before.
2. **Given** an open review, **When** the user saves, the automatic save runs, or a new message goes to the agent, **Then** the original file still has the same bytes, and the panel says that the file waits for the review.
3. **Given** an open review, **When** the user makes the last decision, **Then** the plugin puts the older version in the version list and saves the result in the original file.
4. **Given** an open review and no edit by the user, **When** the user discards all changes, **Then** the original file has not changed at all.

---

### User Story 2 - Decide on each changed cell in Excel (Priority: P1)

The agent changes three cells. Each changed cell has a color. A list shows the cell, the old content, and the new content. The user keeps two and discards one.

**Why this priority**: Version 0.4.0 saves agent changes in Excel with no mark. An error in one cell is hard to find there.

**Independent Test**: Ask the agent to change `C2:C4` of an example file, of which one cell has a formula. Keep two and discard one.

**Acceptance Scenarios**:

1. **Given** a change of three cells by the agent, **When** the review opens, **Then** the title of the list is "3 agent changes", and each line has the cell, the old content, the new content, **Keep**, and **Discard**.
2. **Given** a changed cell with a formula, **When** the user looks at the list, **Then** it shows the old and the new formula, not only the results.
3. **Given** a line or a highlighted cell, **When** the user selects **Discard**, **Then** the cell has its old content and its old format again, and the highlight goes away.
4. **Given** a line or a highlighted cell, **When** the user selects **Keep**, **Then** the new content stays, and the highlight goes away.
5. **Given** a review, **When** the user selects **Keep all** or **Discard all**, **Then** this decides all open changes.
6. **Given** a cell with a formula whose result changes only because a different cell changed, **When** the review opens, **Then** this cell has no highlight and no line.
7. **Given** a long list, **When** the user moves to a line with the mouse or the keyboard, **Then** the document shows the place of this change, and the user can decide with the keyboard.
8. **Given** a selection, **When** the user starts a quick edit from the AI menu, **Then** its changes are in the same list and wait for a decision.
9. **Given** a highlighted cell, **When** the user selects it, **Then** a small box next to it shows the old content with **Keep** and **Discard**, and its line in the list is selected.

---

### User Story 3 - Decide on each change in Word (Priority: P1)

The agent rewrites two sentences. The text shows tracked changes, and the same list shows the inserted and the deleted text. The user keeps one and discards the other.

**Why this priority**: Word and Excel come in the same step by decision of the owner, with one list and the same rules.

**Independent Test**: Use a document that already has a tracked change by another person. Ask the agent for two changes, keep one, and discard the other.

**Acceptance Scenarios**:

1. **Given** two changes by the agent, **When** the review opens, **Then** the list has one line for each change with the deleted and the inserted text, **Keep**, and **Discard**.
2. **Given** a change, **When** the user selects **Keep**, **Then** the new text is normal text with no mark.
3. **Given** a change, **When** the user selects **Discard**, **Then** the old text is back with its format.
4. **Given** tracked changes of other persons, **When** the user keeps or discards all, **Then** those marks stay as they are.

---

### User Story 4 - Decide on large changes as one batch (Priority: P2)

The agent sorts a table, inserts rows, or changes the page setup. The panel shows this as one entry with a description, and the user keeps or discards it as a whole.

**Why this priority**: These changes have no old value for each cell or no mark in Word. Without a rule they would pass unseen, which is worse than no review.

**Independent Test**: Ask the agent to sort a table and to insert two rows, and for Word to change the margins. Discard each one.

**Acceptance Scenarios**:

1. **Given** a sort, inserted or deleted rows, or a format change in Excel, **When** the review opens, **Then** the list has one entry for the batch, and it says what kind of change it is.
2. **Given** a change of the page setup, a style, a header, or a chart in Word, **When** the review opens, **Then** the list has one entry for the batch and says that Word shows no mark for it.
3. **Given** such an entry, **When** the user selects **Discard**, **Then** the document is as it was before the batch.
4. **Given** an edit by the user after the batch, **When** the user selects **Discard** for the batch, **Then** the panel first says which later edits this removes, and it does nothing without a confirmation.

---

### User Story 5 - Continue the review after a restart (Priority: P2)

The user closes the app, or the app stops, in an open review. When they open the file again, the review is there with the decisions that they already made.

**Why this priority**: Before, a restart lost only the list of open files. With the review, the draft holds work that is in no other place.

**Independent Test**: Decide one of three changes, stop the app by force, start it, and open the file.

**Acceptance Scenarios**:

1. **Given** an open review, **When** the app stops and the user opens the file again in the same conversation, **Then** the panel offers the review with all open changes, the earlier decisions, and the edits of the user.
2. **Given** an open review from before, **When** the original file has changed in the meantime, **Then** the panel shows a conflict and writes nothing until the user selects.
3. **Given** an open review, **When** the user closes the panel, **Then** the panel says that the review stays and that the original file has not changed.

---

### User Story 6 - The agent knows the result and cannot decide (Priority: P2)

The agent learns that its changes wait for a review. With the next message, it learns which ones the user kept and which ones they discarded. It cannot decide or save.

**Why this priority**: If the agent believes that a discarded change is in the file, its next step is wrong. If it could accept its own change, the review would have no value.

**Independent Test**: Keep one change and discard one, then ask the agent what is in the file. In an open review, ask it to accept and save its own changes.

**Acceptance Scenarios**:

1. **Given** a change by the agent, **When** its tool returns, **Then** the answer says that the change waits for a review and is not saved.
2. **Given** a finished review, **When** the user sends the next message, **Then** the agent gets the list of kept and discarded changes.
3. **Given** an open review, **When** the agent tries to save, to accept or reject a tracked change, or to change the review switch, **Then** the plugin refuses, and the draft and the original file stay as they are.
4. **Given** an open review, **When** the agent reads the file, **Then** it gets the content that the user sees, with the open changes.

---

### User Story 7 - Turn the review off (Priority: P3)

A user who wants direct saves turns the review off with one switch in the panel.

**Why this priority**: Some users trust the version list and want speed. This is an exception, so the review is on by default.

**Independent Test**: Turn the switch off, ask for a change, and see the direct save. Turn it on, ask for a change, and see the review.

**Acceptance Scenarios**:

1. **Given** a new installation or an update, **When** the user opens the panel, **Then** the review is on.
2. **Given** the switch is off, **When** the agent changes a file, **Then** the plugin saves it as version 0.4.0 does, with the older version in the list.
3. **Given** an open review, **When** the user turns the switch off, **Then** the open review stays until the user decides, and only later changes save directly.

### Edge Cases

- **The user edits a highlighted cell**: the value of the user stays, and the highlight and the line go away.
- **The user types in text that the agent inserted in Word**: this text becomes a part of the change. **Discard** first asks, because it also removes the text of the user.
- **The agent changes a cell a second time**: the old content in the list stays the one from before the first change. If the new content is equal to it, the line goes away.
- **A change by the agent after inserted rows or a sort**: each line still points to the correct cell. If this is not possible, the lines become a part of the batch.
- **A displayed value is rounded or has a format**: **Discard** puts back the exact old value and not the displayed text.
- **The Word file has marks of the agent from an earlier time**, for example from version 0.4.0: they are not a part of the new review and stay as they are.
- **The Word file is protected**, so that marks cannot be accepted or rejected: **Keep** leaves the marks in the file, **Discard** puts back the draft from before the change, and the panel says so.
- **A different program changes the original file in an open review**: the user can save a copy, load the version of the disk, or finish the review first. "Keep my version" is possible only after the last decision, because it would write unchecked changes.
- **The user goes back to an older version in an open review**: the panel asks first. The draft goes to the version list, and the review ends.
- **The user saves a copy in an open review**: the copy has the draft with all open changes, and the panel says so before.
- **The same file is open in two conversations**: each has its own draft and review. After one of them saves, the other one shows a conflict.
- **The file is opened in a different conversation than the one with the open review**: the original opens, and the panel says that a review is open and where.
- **The original file was moved or deleted**: the draft and the review stay, and the user can save a copy.
- **The agent changes the file with a command and not with the Office tools**: there is no review. The panel shows the change from outside, and the older version is in the list. The README names this limit.
- **A PowerPoint file**: agent changes still save directly until spec 005. The panel says so in the PowerPoint file.
- **The last save fails**, for example because the disk is full: the review result stays in the draft, and the user can try again.

## Requirements *(mandatory)*

### Functional Requirements

**The original file**

- **FR-001**: While a review is open, the plugin MUST NOT change the original file on any path: the Save button, the shortcut, the automatic save, the save before a turn of the agent, a tool of the agent, or a close of the panel or the app.
- **FR-002**: After the last decision, the plugin MUST put the older version in the version list and then save the result. If the result is equal to the original file, it MUST write nothing.
- **FR-003**: If the original file changed in the meantime, the plugin MUST write nothing and MUST let the user select, as in version 0.4.0.
- **FR-004**: Edits of the user in an open review MUST stay in the draft and go to the original file with the review. The panel MUST say so when the user saves.

**What the user sees**

- **FR-005**: The panel MUST show that a review is open, that the original file has not changed, and how many changes are open.
- **FR-006**: Word and Excel MUST use the same list, the same buttons, and the same rules.
- **FR-007**: In Excel, each cell that the agent changed MUST have a highlight. The list MUST show the cell with its sheet, the old content, and the new content, with formulas as formulas.
- **FR-008**: In Word, each change of the agent MUST be a tracked change with the author name of the agent. The list MUST show the inserted and the deleted text.
- **FR-009**: A cell whose result changes only through a calculation MUST have no highlight and no line.
- **FR-010**: Users MUST be able to select a line of the list and see its place in the document.
- **FR-011**: The highlight MUST NOT be in the saved file.
- **FR-012**: The list and the buttons MUST work with the keyboard. A change MUST be visible by more than color alone.

**Decisions**

- **FR-013**: Users MUST be able to keep or discard each change in the list and at its place in the document, and all changes at once. In Excel, a selected highlighted cell MUST show its old content with **Keep** and **Discard** next to it. In Word, the accept and reject functions that the editor has are the way at the place. A batch is decided only in the list.
- **FR-014**: **Discard** MUST put back the exact old content and format. **Keep** in Word MUST make the change normal text.
- **FR-015**: A change that has no old value for each cell, or no mark in Word, MUST be one entry for the batch, with a description of its kind. **Discard** MUST put back the state from before the batch.
- **FR-016**: If a **Discard** also removes content of the user, or a later change, the panel MUST name it and ask first. The removed state MUST go to the version list.
- **FR-017**: Tracked changes of other persons, and marks of the agent from before the review, MUST stay as they are.
- **FR-018**: Each kind of change that the agent can make in Word and Excel MUST be in the list, as a single change or as a batch. A kind that the plugin does not know MUST count as a batch.

**The agent**

- **FR-019**: The answer of a tool MUST tell the agent that the change waits for a review.
- **FR-020**: The plugin MUST refuse each try of the agent to save, keep, discard, accept, or reject in an open review, or to change the switch. The refusal MUST be a check in the plugin and not only an instruction to the agent.
- **FR-021**: With the next message of the user, the agent MUST get the list of kept and discarded changes, one time.
- **FR-022**: A quick edit from the AI menu MUST go through the same review.
- **FR-023**: The agent MUST read the draft with the open changes, so that it continues from what the user sees.

**Restart and storage**

- **FR-024**: The review, its decisions, and its draft MUST survive a normal quit and a sudden stop of the app. After a sudden stop, only edits that the user made by hand in the last 10 seconds may be missing.
- **FR-025**: An open review MUST stay until the user decides. The plugin MUST NOT delete it because of its age.
- **FR-026**: The data of a review MUST stay on the computer, in the data folder of the plugin.

**The switch**

- **FR-027**: The review MUST be on by default, also after an update. One switch in the panel MUST turn it off and on for all files of the user on this computer.

**README, documents, and licence**

- **FR-028**: Both README files MUST describe the review, the switch, the rules for batches, and when the original file changes. They MUST replace the present statement that agent edits write to the original directly, and say that PowerPoint still does.
- **FR-029**: Both README files MUST name the limit for changes that the agent makes with a command and for changes through the open tool port (D-O11 in spec 006), which the review does not list. They MUST say that open reviews are stored on the computer without encryption, and where, and that a sudden stop can lose the last 10 seconds of edits by hand.
- **FR-030**: The rules of spec 001 for the licence MUST hold. If this step changes the editor engine, each changed engine file MUST have a line about the change, and `NOTICE` MUST name the change next to the five patches that exist.
- **FR-031**: No code may come from the other plugins that the plan compares. One of them has no licence, one has the AGPL, and two need a paid licence.
- **FR-032**: The pull request MUST remove the line of step 4 from "Known Gaps" in the constitution.

### Key Entities

- **Review**: The open changes of one file in one conversation. It has a draft, a start state, a list of changes, and the state open or finished. It ends with the last decision.
- **Change**: One item that the user can decide: a cell with its old and new content, or a tracked change in Word with its inserted and deleted text.
- **Batch**: A change that can be decided only as a whole. It has a kind, a description, and the state of the draft from before.
- **Decision**: Kept, discarded, or replaced by an edit of the user. The agent gets it with the next message.
- **Review switch**: One setting of the user, on by default.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of the tests with an open review, the original file has the same bytes as before. The tests cover each path of FR-001 for Word and for Excel.
- **SC-002**: Each rule of FR-001 to FR-027 has at least one test for Word and one for Excel, where the rule applies to both.
- **SC-003**: After **Discard all** with no edit of the user, the original file is identical to the one from before the agent started, in 100% of the tests.
- **SC-004**: After **Keep all**, the file opens in Microsoft Office with no repair message, no highlight, and no open mark of the agent.
- **SC-005**: After a forced stop in an open review, 100% of the open changes and earlier decisions are there again.
- **SC-006**: 100% of the tries of the agent to save or decide in an open review are refused.
- **SC-007**: The owner finds and discards one wrong value among 20 changed cells in less than 2 minutes. They do not know before which one is wrong (D-O17).
- **SC-008**: With 1,000 changed cells on the Mac of the owner, the list opens and goes to another line within 1 second, and **Keep all** ends within 10 seconds.

## Assumptions

- **Decision D-O1** (owner, 2026-12-23): The original file changes only after the user decides.
- **Decision D-O5** (owner, 2026-12-23): The review is on by default, with one switch.
- **Decision D-O18** (owner, 2026-12-23): In Excel, **Keep** and **Discard** are next to the cell and in the list.
- The plan does not name these points, and this spec sets them: the question before a **Discard** that removes later edits (FR-016), the handling of older marks of the agent (FR-017), an unknown kind of change as a batch (FR-018), the choices for a conflict in an open review, and the notice in a different conversation.
- The limits in SC-007 and SC-008 are targets of this spec and not of the plan.
- The check on the Windows x64 computer of the owner is done before the pull request opens (D-O15). The agent does it through a session that the owner starts there (D-O22).
- The GenOffice version does not change (decision D-O6).
- Out of scope: PowerPoint (spec 005), a review of changes that a different program makes, a review by more than one person, and a list of old finished reviews.
