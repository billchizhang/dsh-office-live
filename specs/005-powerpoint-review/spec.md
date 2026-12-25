# Feature Specification: Review of Agent Changes in PowerPoint

**Feature Branch**: `005-powerpoint-review`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Spec 004, which defines the review. This is step 5 of the plan.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 5 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR): the original file waits for the decision in all three file types.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See and decide on a batch of slide changes (Priority: P1)

The agent changes the titles of two slides and moves a picture. Each changed element has a frame. The user looks at the slides, and keeps or discards the batch.

**Why this priority**: After spec 004, PowerPoint is the only file type where an agent change is saved with no mark and no question.

**Independent Test**: Ask the agent to change elements on two slides of an example file, look at the frames, and discard the batch.

**Acceptance Scenarios**:

1. **Given** a change by the agent on two slides, **When** the review opens, **Then** each changed element has a frame, and the list has one entry with the slide numbers and the count of changed elements.
2. **Given** this entry, **When** the user selects **Keep**, **Then** the new slides stay, the frames go away, and the original file is saved.
3. **Given** this entry, **When** the user selects **Discard**, **Then** each slide is as it was before the batch, and the original file has not changed.
4. **Given** an entry, **When** the user selects a slide number in it, **Then** the editor shows this slide.

---

### User Story 2 - The original file waits in all three file types (Priority: P1)

The user can rely on one rule: no agent change is in the original Word, Excel, or PowerPoint file before they have decided.

**Why this priority**: One rule with an exception is a rule that people get wrong.

**Independent Test**: Run the tests of spec 004 for the original file with a PowerPoint file.

**Acceptance Scenarios**:

1. **Given** an open review of a PowerPoint file, **When** the user saves, the automatic save runs, the agent gets a new message, or the app stops, **Then** the original file has the same bytes as before.
2. **Given** an open review, **When** the app starts again and the user opens the file, **Then** the review is there.
3. **Given** an open review, **When** the agent tries to save, **Then** the plugin refuses.

---

### User Story 3 - Decide on several batches (Priority: P2)

The user asks for a second change before they have decided on the first one. The list has two entries, and the user keeps the first and discards the second.

**Why this priority**: People often correct the agent with a second message. If both batches were one, the user would lose the good part with the bad one.

**Independent Test**: Ask for two changes on different slides, then for two on the same slide, and decide on them in both orders.

**Acceptance Scenarios**:

1. **Given** two batches on different slides, **When** the user discards one, **Then** the other one stays as it is.
2. **Given** two batches on the same slide, **When** the user discards the later one, **Then** the slide has the state after the first batch.
3. **Given** two batches on the same slide, **When** the user discards the earlier one, **Then** the panel says that this also removes the later one, and it does nothing without a confirmation.

### Edge Cases

- **New slide**: the full slide has a frame, and **Discard** removes it.
- **Deleted slide**: it cannot have a frame. The entry names it, and **Discard** puts it back in its old place.
- **New order of slides**: the entry says so, and **Discard** puts back the old order.
- **Change of the layout, the theme, or the master**: the entry names it and the slides that it affects.
- **Change with nothing to see on the slide**, such as speaker notes: the entry names it.
- **The user edits a slide after the batch**: **Discard** names the slides with later edits and asks first. The removed state goes to the version list.
- **Slides with a video, a chart, an animation, or a link between slides**: they work as before after **Discard**.
- **A quick edit of text boxes**: it is one batch in the same review.
- **The review switch is off**: changes save directly, as for Word and Excel.

## Requirements *(mandatory)*

### Functional Requirements

**Review**

- **FR-001**: All requirements of spec 004 for the original file, the agent, the restart, the storage, and the switch MUST hold for `.pptx` files.
- **FR-002**: Each element that the agent changed or added MUST have a frame while its batch is open. The frame MUST NOT be in the saved file.
- **FR-003**: The list MUST have one entry for each batch, with the slides, the count of changed elements, and each change that has no frame: a deleted slide or element, a new order, notes, a layout, a theme, or a master.
- **FR-004**: Users MUST be able to keep or discard each batch, and all batches at once. The list, the words, and the buttons MUST be the ones of spec 004.
- **FR-005**: **Discard** MUST put back the slides from before the batch with all their content: text, format, pictures, media, charts, animations, notes, links, and place.
- **FR-006**: If a **Discard** also removes a later batch or an edit of the user, the panel MUST name it and ask first. The removed state MUST go to the version list.
- **FR-007**: Slides that a batch does not change MUST stay as they are in both decisions.
- **FR-008**: The notice of spec 004 that PowerPoint saves directly MUST go away.

**README, documents, and licence**

- **FR-009**: Both README files MUST say that the original file waits for the decision in all three file types, and that PowerPoint has a decision for each batch and not for each element.
- **FR-010**: The rules of spec 001 and the rules FR-030 and FR-031 of spec 004 for the licence MUST hold for each change, also in the editor engine.
- **FR-011**: The pull request MUST remove the line of step 5 from "Known Gaps" in the constitution.

### Key Entities

- **Batch**: All changes of one tool call of the agent in a presentation. It has the slides, the changed elements, and the slides from before.
- **Review**, **Decision**, **Review switch**: As in spec 004.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of the tests with an open review, the original `.pptx` file has the same bytes as before, for each path of FR-001 in spec 004.
- **SC-002**: Each test of a review rule for Word and Excel that applies to PowerPoint also passes for PowerPoint.
- **SC-003**: After **Discard**, the slides are the same as before in 100% of an example set with pictures, a chart, a video, an animation, notes, and links.
- **SC-004**: After **Keep all**, the file opens in Microsoft PowerPoint with no repair message and no frame.
- **SC-005**: The owner, who knows the review from Excel, keeps and discards a PowerPoint batch with no more explanation (D-O17).

## Assumptions

- The decision for a full batch, and not for each element, comes from the plan.
- One tool call of the agent is one batch. The plan does not define this; the agent already sends its changes for one request in one call.
- The rule for two batches on the same slide (story 3) and the list for changes with no frame (FR-003) are set by this spec.
- The decisions D-O1 and D-O5 are made in spec 004.
- **Decision D-O13** (owner, 2026-12-23): The PowerPoint editor gets a small change for the frames and for the way to a slide.
- The check on the Windows x64 computer of the owner is done before the pull request opens (D-O15). The agent does it through a session that the owner starts there (D-O22).
- Out of scope: a decision for each element or word in PowerPoint, and a picture of the slide before and after side by side.
