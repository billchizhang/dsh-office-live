# Implementation Plan: Review of Agent Changes in PowerPoint

**Branch**: `005-powerpoint-review` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-powerpoint-review/spec.md`

## Summary

The review of spec 004 already has batches, copies, the blocked save, the restart, and the list. This step adds what is
special for slides. One new host file compares two presentations and says which slides and elements are different. The
same file puts single slides back, so that one batch can go and another can stay. The editor gets one small change: it
draws a frame around each changed element and goes to a slide when the user selects it in the list.

## Technical Context

**Language/Version**: JavaScript (ES modules) for host and panel; TypeScript for the small change in the editor

**Primary Dependencies**: None new. `fflate` and `@xmldom/xmldom`, which the templates use already

**Storage**: The folder of spec 004, with `before-<number>.pptx` copies

**Testing**: `node --test` with made-up presentations and no editor; `npm run check:review` with the real editor;
Microsoft PowerPoint for the final files

**Target Platform**: Windows x64 and macOS with Apple silicon

**Project Type**: Desktop plugin with a changed editor

**Performance Goals**: None in the spec. The time to compare a file of 50 MB is measured and written down

**Constraints**: Slides that a batch does not change stay byte for byte; no code from another plugin; the list, words, and
buttons of spec 004

**Scale/Scope**: 11 requirements; one new host file; 3 small changes at marked places in the editor

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | The block of spec 004 must also hold for `.pptx` | Pass. The same save function; the tests of spec 004 run for the third file type |
| II. User decides | This spec closes the last gap | Pass. Unknown changes are found by comparison and are in the entry |
| III. Local only | New messages to the editor frame | Pass. Fixed origin and source, as for the present messages. The package is read with the limits of the templates |
| IV. Chosen model only | Not touched | Pass. The note for the agent has slide numbers only |
| V. Upstreams and credit | The plan names no engine change for PowerPoint, so it needs the owner | Pass. The owner approved it: D-O13 in [decisions.md](decisions.md) |
| VI. Good guest | Not touched | Not touched |
| VII. Two platforms, two languages | New texts | Pass. Both dictionaries |
| VIII. Evidence | A slide that is put back must be proven | Pass by plan. An example set with all kinds of content, on both systems |

**Gate result**: Pass. The engine change is in Complexity Tracking, and the owner approved it on 2026-12-23 (D-O13).

## Project Structure

### Documentation (this feature)

```text
specs/005-powerpoint-review/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   ├── deck.md
│   └── slide-frames.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
host/
├── deck.js              # new: compares two presentations and puts slides back
├── review.js            # batches of slides; which batches depend on each other
├── tools.js             # result and refusals of spec 004, now also for slides
├── quick.js             # quick edits of text boxes go through the review
└── texts/en.js, zh.js
client.js                # entry with slides, frames, go to a slide; the old notice goes away
scripts/
├── dsh-review-slides.tsx  # new: frames and "go to slide" (D-O13)
├── desktop-engine.mjs   # puts the file in place and connects it
└── review-check.mjs     # the part for PowerPoint
test/
├── deck.test.js         # new: compare and put back, with made-up files
└── review.test.js       # the rules of spec 004 for the third file type
README.md, README.zh.md, NOTICE, CLAUDE.md, .specify/memory/constitution.md
```

**Structure Decision**: The comparison and the way back are in the host part, because it can be tested there without the
editor. The editor only shows.

## Order of the Work

1. Proof points S1 to S3 in the real editor.
2. `host/deck.js` with its tests.
3. Batches of slides in `host/review.js`, and all rules of spec 004 for `.pptx`.
4. The frames and "go to slide".
5. The panel, the check with the real editor, and Microsoft PowerPoint.
6. Documents and `NOTICE`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Engine change in PowerPoint (option 3 of Principle V), not named by the plan: `dsh-review-slides.tsx`, connected at 3 places (one in `host-bridge.ts`, two in `App.tsx`) | FR-002 needs a frame around each changed element, on each changed slide. Story 1 needs a way to go to a slide | The editor has one frame for the work of the agent. It draws one box around all given elements, on one slide, and has no message to go to a slide. The version with no engine change does not meet FR-002 (D-O13) |
