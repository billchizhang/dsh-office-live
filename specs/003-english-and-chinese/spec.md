# Feature Specification: English and Chinese

**Feature Branch**: `003-english-and-chinese`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Spec 002, so that the messages for the Mac are translated in the same step. This is step 3 of the plan.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 3 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR): the panel, the messages, and the documentation are in English and Chinese.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Use the panel in English (Priority: P1)

A person who reads English and no Chinese sets DeepSeek Harness to English. The Office panel, its messages, and the editor in it are in English.

**Why this priority**: The plugin has 269 texts, and all of them are in Chinese. A person who cannot read them cannot answer a question about a conflict in their own file.

**Independent Test**: With DeepSeek Harness in English, do each task of the first-use section of the README, cause one conflict and one error, and look for a Chinese text.

**Acceptance Scenarios**:

1. **Given** DeepSeek Harness in English, **When** the user opens the panel, a file, the version list, and the template list, **Then** each text is in English.
2. **Given** a file that a different program changed, **When** the panel shows the choices, **Then** the question and each choice are in English.
3. **Given** an error in the host part, for example a file outside the workspace, **When** the panel shows it, **Then** the message is in English.
4. **Given** an open file, **When** the user looks at the menus of the editor, **Then** they are in English.

---

### User Story 2 - Nothing is lost in Chinese (Priority: P1)

A present user has DeepSeek Harness in Chinese. After the update, the panel is as before.

**Why this priority**: All present users read Chinese, and the texts of the first author are good. A loss for them is not a fair price for English.

**Independent Test**: Compare the texts of the panel in Chinese before and after the update.

**Acceptance Scenarios**:

1. **Given** DeepSeek Harness in Chinese, **When** the user does the first-use tasks, **Then** each text is in Chinese and has the same meaning as in version 0.4.0.
2. **Given** a Chinese quick-edit request that worked in version 0.4.0, **When** the user sends it, **Then** it works in the same way.

---

### User Story 3 - Ask for a quick edit in English (Priority: P2)

A user selects text and writes "shorten this" or "fix grammar". The plugin makes a quick edit, as it does for the same request in Chinese.

**Why this priority**: The plugin recognises a quick edit mostly from Chinese words. Without this, English users get a slower path for simple requests.

**Independent Test**: Send a fixed list of English requests and compare for each one whether it was a quick edit or a conversation.

**Acceptance Scenarios**:

1. **Given** a selection, **When** the user writes "shorten", "rewrite", "fix grammar", "proofread", or "translate to French", **Then** a quick edit starts where the same request in Chinese starts one.
2. **Given** a selection, **When** the user writes "shorten the whole document" or "explain this formula", **Then** the request goes to the conversation and not to a quick edit.

---

### User Story 4 - The agent works in the language of the user (Priority: P2)

The agent understands the Office tools for a request in English and in Chinese, and it answers in the language of the user.

**Why this priority**: The tool texts change from Chinese to one English version. This must not make the agent worse for a Chinese request.

**Independent Test**: Give the agent the same set of tasks in English and in Chinese, and compare the results.

**Acceptance Scenarios**:

1. **Given** an open file, **When** the user asks for the same change in English or in Chinese, **Then** the agent makes the correct change in both cases.
2. **Given** a request in Chinese, **When** the agent answers, **Then** the answer is in Chinese.

---

### User Story 5 - Read the documentation in English or Chinese (Priority: P2)

A visitor of the project page reads the README in English. One link leads to the Chinese README, with the text of the first author.

**Why this priority**: The README is the first contact with the project. The Chinese text is the work of the first author and stays.

**Independent Test**: Follow the installation guide in each language on a computer.

**Acceptance Scenarios**:

1. **Given** the project page, **When** a visitor opens it, **Then** the README is in English, with the credit to the first author and a link to the Chinese version at the top.
2. **Given** the Chinese README, **When** a visitor opens it, **Then** it has the text of the first author, brought up to date, with the same credit.

### Edge Cases

- DeepSeek Harness has a language that is not English or Chinese: the panel is in English.
- The user changes the language with an open file: the texts of the panel change, and no edit is lost. The editor changes at the latest when the file is opened the next time.
- An installation command runs outside DeepSeek Harness: it uses the language of the system, and English if that is neither of the two.
- A text has a value in it, for example a file name or a count: the sentence is correct in both languages, also for one and for many.
- A long English text in a narrow panel: it wraps, and no button is cut off.
- A template field, a file name, or a sheet name is in Chinese: it is content and is never translated.
- A request mixes both languages: the rules of both languages apply, and if one of them says "conversation", the request goes to the conversation.

## Requirements *(mandatory)*

### Functional Requirements

**Panel, messages, and editor**

- **FR-001**: Each text that the plugin shows to a user MUST exist in English and in Chinese. This includes the panel, error messages, questions, the plugin description, and the description in the package data.
- **FR-002**: The panel MUST follow the language setting of DeepSeek Harness. For each other language it MUST use English.
- **FR-003**: A message of the host part MUST be in the language of the panel that sent the request.
- **FR-004**: The editor in the panel MUST start in the language of the panel.
- **FR-005**: Dates, times, and names that the plugin makes, such as the name of a copy, MUST follow the language of the panel. Names that exist already MUST stay.
- **FR-006**: The author name of agent changes MUST be the same in both languages, so that older and newer changes belong together.
- **FR-007**: The language MUST NOT change a value, a formula, or a format in a document.
- **FR-008**: The messages of all commands in the repository MUST be in English and in Chinese. This includes the scripts of the first author for the Windows offline package, of which only the texts change. A file with a Chinese name MUST get an English name.

**Requests to the agent**

- **FR-009**: The texts for the agent and for the model of a quick edit MUST exist in one English version.
- **FR-010**: The agent MUST answer in the language of the user.
- **FR-011**: English requests MUST start a quick edit under the same conditions as Chinese ones. The words that send a request to the conversation MUST exist in both languages too.

**Quality of the texts**

- **FR-012**: An automatic test MUST fail when a text is missing in one language, and when a file outside the Chinese texts and documents has a text only in Chinese. Chinese request words and Chinese example content in tests are permitted.
- **FR-013**: One more language MUST need only its texts, and no change of a function.

**README, documents, and licence**

- **FR-014**: `README.md` MUST be in English. The Chinese text of the first author MUST move to `README.zh.md`, with its history. Each one MUST link to the other and MUST have the credit at the top.
- **FR-015**: The installation guide and the guide of the offline package MUST exist in both languages.
- **FR-016**: The contributor guide, the change log, and the names of all tests MUST be in English. The Chinese text of the first author MUST stay available.
- **FR-017**: Both README files MUST list the supported languages and MUST have the same facts about functions, limits, and privacy.
- **FR-018**: The rules of spec 001 for the licence MUST hold. A translation of a text of the first author MUST say that it is one.
- **FR-019**: The English and Chinese work MUST be in separate commits, apart from work that is only for the fork, so that the owner can offer it to the first author (D-O9).
- **FR-020**: The pull request MUST correct the statement in `CLAUDE.md` that the texts are in Chinese, and MUST remove the line of step 3 from "Known Gaps" in the constitution.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the texts for users exist in both languages. The plan counted 269 Chinese texts on 2026-12-23. A person who reads only English finds no place in the repository that they cannot read, except the Chinese versions of documents.
- **SC-002**: With DeepSeek Harness in English, the owner completes the first-use tasks of the README and resolves one conflict, and meets no Chinese text of the plugin (D-O17).
- **SC-003**: Each request of a list of at least 20 Chinese requests takes the same path as in version 0.4.0. The list is made with the code of that version, because it has no test for this.
- **SC-004**: In a list of at least 20 English and 20 Chinese requests, 100% take the expected path (quick edit or conversation).
- **SC-005**: For a set of at least 6 tasks, two for each file type, a real model makes the correct change for the English and for the Chinese request.
- **SC-006**: The test for missing texts rejects a text that exists in only one language.

## Assumptions

- **Open decision D-O9**: The macOS and English work is offered to the first author at the end of this step. This is the recommendation of the plan. The owner makes the offer; the agent opens no pull request in the other repository on its own.
- "Chinese" is Simplified Chinese, as in version 0.4.0.
- **Decision D-O12** (owner, 2026-12-23): English is added throughout, and not only in the panel. Chinese stays next to it for users.
- The owner checks the English and the new Chinese texts. If no person who reads Chinese checked them, the pull request says so (D-O17).
- The check on the Windows x64 computer of the owner is done before the pull request opens (D-O15). The agent does it through a session that the owner starts there (D-O22).
- Out of scope: French and other languages, the language of the user's documents, and a test of the Windows offline package, which the fork does not publish (D-O10).
