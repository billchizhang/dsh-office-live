# Implementation Plan: Credit, Licence, and Tests on Two Platforms

**Branch**: `001-credit-and-tests` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-credit-and-tests/spec.md`

## Summary

The README names the first author at the top, in English and Chinese, and says what the fork does not have yet.
One small script compares the fork with the commit that it is based on, and fails when the licence, a notice, or a
statement of change is missing. The present test workflow runs the 24 tests on Windows with two Node.js
versions, and the owner runs the same tests on their Mac before a merge. The rules and specs of the project become part of the repository, without the tool that made them. No function of
the plugin changes.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js `^22.19.0 || >=24.0.0`; YAML for the workflow

**Primary Dependencies**: None new. The check uses Node.js and `git`

**Storage**: One new data file, `scripts/fork.json`

**Testing**: `node --test`; the check has its own unit tests with made-up files

**Target Platform**: The Windows x64 computer and the Mac with Apple silicon of the owner (D-O21)

**Project Type**: Desktop plugin (one package, no build step)

**Performance Goals**: The checks of one system in 10 minutes or less (SC-002)

**Constraints**: No secret, no model, no editor in the tests; `host/` and `client.js` stay as they are (FR-014)

**Scale/Scope**: 24 present tests, about 45 files of the first author, 2 of them changed today

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | Pass. No code of the save path changes | Pass |
| II. User decides | Not touched | Not touched |
| III. Local only | Pass. No server changes | Pass |
| IV. Chosen model only | Pass. The tests have no key and call no model | Pass. The check reads only files of the repository |
| V. Upstreams and credit | This spec closes the gap | Pass. The check enforces the rules of section 4 of the licence |
| VI. Good guest | Not touched | Not touched |
| VII. Two platforms, two languages | Closes the gap of the tests on macOS; new README text is in both languages | Pass. The check ignores line endings, so it works on Windows |
| VIII. Evidence | Closes the gap for unit tests | Pass. Three broken examples prove the check (SC-004) |

**Gate result**: Pass, with no deviation.

## Project Structure

### Documentation (this feature)

```text
specs/001-credit-and-tests/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   ├── licence-check.md
│   └── ci.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
README.md                      # credit block, planned functions, where the package comes from
NOTICE                         # names package.json (it cannot hold a comment)
CONTRIBUTING.md                # licence rules, project rules, and how to get Spec Kit (English and Chinese)
.gitignore                     # leaves out the Spec Kit files
CLAUDE.md, specs/              # become part of the repository (FR-016); CLAUDE.md names the new tests and check
package.json                   # one new command: check:licence
.github/workflows/test.yml     # Removed (D-O21)
scripts/
├── fork.json                  # new: names of both projects and the base commit
└── licence.mjs                # new: the check
test/
└── licence.test.js            # new: good case and broken cases
.specify/memory/constitution.md  # becomes part of the repository; the two lines of step 1 leave "Known Gaps"
```

**Structure Decision**: The check is a script next to the other scripts, and its rules are one pure function that the
tests call directly. `host/` and `client.js` do not change. The "About" text of the repository on GitHub also gets the credit
(R9 in [research.md](research.md)).

## Complexity Tracking

No deviation. The table is empty.
