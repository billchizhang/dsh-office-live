# Implementation Plan: English and Chinese

**Branch**: `003-english-and-chinese` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-english-and-chinese/spec.md`

## Summary

Each text gets a key and lives in a dictionary for each language. The panel gives its dictionary to the language service
of DeepSeek Harness, which also tells it the active language. The panel sends this language with each request, and the
host part answers in it. The editor gets the language through a function that it already has. The texts for the agent
become one English version. The documents move to English, and the Chinese text of the first author stays next to them
with its history. Tests fail when a text is missing in one language or when Chinese text is outside its place.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js `^22.19.0 || >=24.0.0`; React from DeepSeek Harness

**Primary Dependencies**: None new. The language service `locale` of DeepSeek Harness (read in 0.3.0-rc.4)

**Storage**: None. The language setting belongs to DeepSeek Harness

**Testing**: `node --test`; the panel file is loaded in a test for the first time; a real model for 6 tasks (SC-005)

**Target Platform**: Windows x64 and macOS with Apple silicon

**Project Type**: Desktop plugin with a panel, a host part, scripts, and documents

**Performance Goals**: A change of the language shows in the panel at once, with no reload

**Constraints**: `client.js` stays one file with no build step; no value, formula, or format in a document changes; one
more language needs only texts

**Scale/Scope**: 269 Chinese texts (93 panel, 124 host, 52 scripts and descriptions), 24 test names, 4 documents

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | Only the name of a copy depends on the language | Pass. The path rules stay |
| II. User decides | Not touched. The author name `DSH (AI)` stays the same | Pass |
| III. Local only | The editor gets a new request from the host | Pass. It uses the present page address with its secret, on the same computer |
| IV. Chosen model only | The instruction for a quick edit changes its language | Pass. It sends the same data as before |
| V. Upstreams and credit | Many files of the first author change | Pass. Each has its line; a translation says that it is one; option 2 is enough for the editor language |
| VI. Good guest | Uses a service that DeepSeek Harness offers | Pass. The registration is undone when the plugin unloads |
| VII. Two languages | This spec closes the gap | Pass. Tests check the dictionaries and the place of Chinese text |
| VIII. Evidence | The first tests for the panel file | Pass. A list of requests in both languages, and a real model for the agent |

**Gate result**: Pass, with no deviation.

## Project Structure

### Documentation (this feature)

```text
specs/003-english-and-chinese/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   ├── texts.md
│   ├── language-of-a-request.md
│   └── quick-edit-words.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
client.js                      # both panel dictionaries, language of DeepSeek Harness, quick-edit words
host/
├── texts.js                   # new: finds a text, fills in values, picks one or many
├── texts/en.js, texts/zh.js   # new: texts of the host part and the scripts
├── index.js, files.js, quick.js, polish.js, templates.js, runtime.js, history.js   # keys in place of texts
├── tools.js, strategy.js      # one English version for the agent
locale/en.json, locale/zh.json   # title and description in the plugin list; both exist already
scripts/                       # messages from the same dictionaries; dsh-selection.ts sends a key, not a text
Start DSH Office.cmd           # was 启动 DSH Office.cmd
test/
├── texts.test.js              # new: same keys, same values, no Chinese in other places
├── requests.test.js           # new: at least 20 English and 20 Chinese requests
├── panel.js                   # new: loads client.js in a test, with a stand-in for DeepSeek Harness
└── *.test.js                  # English names; Chinese example content stays
README.md / README.zh.md, CONTRIBUTING.md / CONTRIBUTING.zh.md, CHANGELOG.md / CHANGELOG.zh.md
docs/INSTALL.md / INSTALL.zh.md, docs/OFFLINE.txt / OFFLINE.zh.txt
package.json, NOTICE, CLAUDE.md, .specify/memory/constitution.md
```

**Structure Decision**: The panel dictionaries stay in `client.js`, because DeepSeek Harness loads this one file and the
project has no build step. The host part and the scripts share `host/texts/`.

## Order of the Work

1. `host/texts.js`, both dictionaries, and the tests for missing texts.
2. The host part and the language of a request.
3. The panel. The words for quick edits get their tests **before** the change, with the present Chinese behavior.
4. The language of the editor.
5. The English texts for the agent, and the comparison with a real model.
6. Scripts and test names.
7. Documents, with `git mv` first and the translation in a second commit, so that Git keeps the history.

The language work and texts that are only for the fork are in separate commits, so that the owner can offer the first part
to the first author (FR-019).

## Complexity Tracking

No deviation and no new engine change. `scripts/dsh-selection.ts` exists already; it only sends keys in place of Chinese
texts.
