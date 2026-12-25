# Implementation Plan: macOS Support

**Branch**: `002-macos-support` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-macos-support/spec.md`

## Summary

One new file, `host/platform.js`, holds every difference between Windows and macOS: the program of the editor, the
files of a complete build, the tools that the build needs, and how a save keeps the access rights. The start code, the
save code, and the scripts ask this file and test for no system themselves. GenOffice already builds and runs on macOS,
so the editor needs no new change. A test on this Mac showed that a save today makes a private file readable for all
users, so the save function is a central part of this step.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js `^22.19.0 || >=24.0.0`. DeepSeek Harness 0.3.0-rc.4 runs the
plugin with Node.js 24.22.3

**Primary Dependencies**: None new. On macOS the plugin uses `/bin/cp`, and on Windows `icacls` and `robocopy`. They are
parts of the system

**Storage**: Drafts, history, and templates in `$DSH_HOME/data/dsh-office-live`, with no change of their form

**Testing**: `node --test` on both systems, with real file rights; `npm run check` with the real editor; a list of 7
points on the Mac of the owner

**Target Platform**: Windows x64 and macOS with Apple silicon

**Project Type**: Desktop plugin that starts a local program

**Performance Goals**: A save is not slower than before in a way that a person sees. The copy and the
comparison of the rights take 25 to 40 ms on this Mac

**Constraints**: Same GenOffice commit and the same five patches; no window, Dock icon, or keychain question; no Apple
certificate

**Scale/Scope**: 5 present places that name a system or an `.exe` file (`host/runtime.js`, `scripts/setup.mjs`,
`scripts/engine-files.mjs`, `scripts/desktop.mjs`, and the save function in `host/files.js`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | The gap "a write keeps the access rights" closes here | Pass. The new file has the old rights before it gets content. Comparison, history, and rename stay in their order |
| II. User decides | Not touched | Not touched |
| III. Local only | Pass. The same loopback ports | Pass. `inside()` stays the only door for a path. The tool port is unchanged (D-O11) |
| IV. Chosen model only | Not touched | Not touched |
| V. Upstreams and credit | Pass. No engine change is planned | Pass. Option 1 and 2 are enough. macOS commits are separate from texts that are only for the fork |
| VI. Good guest | The Mac must show no second app | Pass by design, proof on the Mac (P1 to P4 in [research.md](research.md)) |
| VII. Two platforms | This spec closes the gap | Pass. A test fails when a file outside `host/platform.js` and the named scripts tests for a system |
| VIII. Evidence | Needs a real Mac | Pass by plan. What is not measured yet is listed as a proof point |

**Gate result**: Pass, with no deviation.

## Project Structure

### Documentation (this feature)

```text
specs/002-macos-support/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   ├── platform.md
│   └── commands.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
host/
├── platform.js          # new: all differences between the systems
├── files.js             # save keeps the rights; compare names in one form
├── index.js             # data folder only for the user
└── runtime.js           # program and environment come from platform.js
scripts/
├── engine-files.mjs     # list of files comes from platform.js
├── setup.mjs            # both systems; checks the tools before a download
├── desktop.mjs          # kind of folder link comes from platform.js
└── check.mjs, probe.mjs # no change; they use the files above
test/
├── platform.test.js     # new: rights, names, links, file lists, no system test elsewhere
└── office.test.js, desktop.test.js   # present tests, unchanged in meaning
README.md, docs/INSTALL.md, NOTICE, CLAUDE.md
.specify/memory/constitution.md       # the two lines of step 2 leave "Known Gaps"
```

`scripts/package-win.mjs`, `scripts/offline.mjs`, and `启动 DSH Office.cmd` are for Windows only and stay as they are.

**Structure Decision**: One file for all differences, as Principle VII asks. The scripts import it from `host/`, as they
already do with `host/runtime.js`.

## Order of the Work

1. `host/platform.js` and its tests, with no change for Windows.
2. The save function, with tests of the rights on both systems.
3. Setup, check, and the connection to DeepSeek Harness on the Mac.
4. The proof points P1 to P7 with the real editor on the Mac.
5. The check on Windows, the documents, and the test of the owner.

Steps 1 and 2 need no editor. Step 3 needs Rust. The agent asks the owner before it installs it.

## Complexity Tracking

No deviation and no engine change. The table is empty.
