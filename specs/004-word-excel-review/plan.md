# Implementation Plan: Review of Agent Changes in Word and Excel

**Branch**: `004-word-excel-review` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-word-excel-review/spec.md`

## Summary

The host part gets one new file, `host/review.js`. It owns each review: the start state, the changes, the decisions, and
the copies for batches, all stored on the disk. The one save function asks it first, so no path can write the original
while a review is open. The editor gets a small own part for Word and one for Excel. It tells the host what one agent call
changed, shows the highlight in Excel, and puts an old value back exactly. The host starts each of these actions through
the tool connection that exists, so the panel only shows the list and sends the decision of the user.

## Technical Context

**Language/Version**: JavaScript (ES modules) for host and panel; TypeScript for the two files that are built into the
editor, as `scripts/dsh-selection.ts` today

**Primary Dependencies**: None new. In the editor: Tiptap and ProseMirror (Word), Univer (Excel), both already there

**Storage**: Files in `$DSH_HOME/data/dsh-office-live/reviews/` and one settings file; see [data-model.md](data-model.md)

**Testing**: `node --test` with a stand-in for the editor; a new command `npm run check:review` with the real editor and
made-up documents; Microsoft Office for the final files

**Target Platform**: Windows x64 and macOS with Apple silicon

**Project Type**: Desktop plugin with a changed editor

**Performance Goals**: **Keep all** for 1,000 cells in 10 seconds or less (SC-008); with 1,000 lines, the list opens
and goes to another line in 1 second or less

**Constraints**: The original has the same bytes while a review is open; no document content in the note for the agent; no
change of the GenOffice commit; all new texts in both languages

**Scale/Scope**: 32 requirements; one new host file, two new editor files, 6 small changes at marked places in the editor

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | The rule must be in the one save function | Pass. `Documents.save` and `changeVersion` ask the review first. The final write uses the same comparison, history, and rename |
| II. User decides | This spec closes the gap | Pass, with the decisions D-O1 and D-O5 of the owner. The host refuses the agent; an unknown change counts as a batch |
| III. Local only | New messages from the editor frame | Pass. They have no content, only "something changed" and an ID, and the panel checks origin and source as before |
| IV. Chosen model only | The agent gets the result of a review | Pass. The note has places and decisions, and no text or value of the document |
| V. Upstreams and credit | An engine change is needed | Pass with the table below. The build stops when a marked place is missing |
| VI. Good guest | Not touched | Pass. An older version ignores the new folder |
| VII. Two platforms, two languages | New texts and files | Pass. Both dictionaries; paths only through present functions |
| VIII. Evidence | Each rule needs a test for both file types | Pass by plan. A table in [quickstart.md](quickstart.md) connects paths and tests |

**Gate result**: Pass. The engine change is in Complexity Tracking. The owner confirmed D-O1 and D-O5 on 2026-12-23.

## Project Structure

### Documentation (this feature)

```text
specs/004-word-excel-review/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   ├── host-api.md
│   ├── agent-tools.md
│   └── editor-review.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
host/
├── review.js            # new: owns reviews, decisions, copies, and the switch
├── files.js             # save, open, edit, and version changes ask the review
├── index.js             # new actions for the panel
├── tools.js             # result "waits for a review"; refuses decisions of the agent
├── strategy.js          # no save in an open review; the result goes to the agent one time
├── quick.js             # Excel quick edits go through the review
└── texts/en.js, zh.js
client.js                # header note, list, switch, questions, keyboard
scripts/
├── dsh-review-docs.ts   # new: built into the Word editor
├── dsh-review-sheets.tsx # new: built into the Excel editor; marks, and the box at a cell (D-O18)
├── desktop-engine.mjs   # puts both files in place and connects them
├── engine-files.mjs     # an editor with no review part is reported as old
├── setup.mjs            # applies own changes on a clean patched state each time
└── review-check.mjs     # new: npm run check:review
test/
├── review.test.js       # new: each rule, for Word and Excel
├── review-panel.test.js # new: the state that the list shows
└── review-editor.js     # new: stand-in for the editor
README.md, README.zh.md, docs/INSTALL.md, docs/INSTALL.zh.md, NOTICE, CONTRIBUTING.md, CLAUDE.md
.specify/memory/constitution.md
```

**Structure Decision**: The host part decides, because it alone writes the original and because its rules can be tested
without the editor. The editor part stays small, because each line in it costs time at the next GenOffice version.

## Order of the Work

1. The proof points E1 to E7 with a small trial in the real editor. They decide if the editor part works as designed.
2. `host/review.js` and the block of the save function, with a stand-in for the editor.
3. Excel in the editor, then Word.
4. The list in the panel.
5. Agent, quick edits, restart, and conflicts.
6. `check:review` on both systems, the time with 1,000 cells, and Microsoft Office.
7. Documents and `NOTICE`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Engine change in Excel (option 3 of Principle V): `dsh-review-sheets.tsx`, connected at 3 places (`mcp-agent-commands.ts`, `op-executor.ts`, and `App.tsx`) | The editor can mark only one range at a time and gives no exact old content (rich text, type, format). FR-007 and FR-014 need both. FR-013 needs **Keep** and **Discard** next to the cell (D-O18); the box uses a function of the editor and no further place | Reading and writing cells with the present tools loses rich text and types. A copy of the full draft for each cell cannot keep one cell and discard another |
| Engine change in Word (option 3): `dsh-review-docs.ts`, connected at 1 place (`mcp-bridge.ts`) | The present list of changes is a text for a model: 200 entries at most, 200 characters each, only the day, and IDs that change after each edit. It cannot separate old marks of the agent from new ones, it does not see a change with no mark, and it has a moved paragraph as two changes | Reading the text list breaks FR-017 and FR-018. Reading the saved file finds the marks but cannot connect them with the ones in the editor |

The plan names both changes as part of the sixth patch.

The review of Word also needs the repair of the marks for whole paragraphs and tables (R14 in [research.md](research.md)). The repair is
work of its own: setup applies `scripts/word-blocks.patch` last, and `npm run check:word` checks it. Without it, a deleted or moved paragraph is a batch.
