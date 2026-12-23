# Implementation Plan: Source Release 0.5.0

**Branch**: `006-source-release` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-source-release/spec.md`

## Summary

The version becomes 0.5.0 in each place, the public name becomes "DSH MS Office Editor", and the links lead to the fork.
The README files describe what the repository is and show new English pictures. A new test keeps the version, the name, and
the links correct. The guide explains the way to a version and back with one folder for each version. The agent prepares
all of this, and the owner sets the mark in the Git history.

## Technical Context

**Language/Version**: Documents in English and Chinese; JavaScript (ES modules) for one new test

**Primary Dependencies**: None

**Storage**: No change. The data folder does not depend on the version or the place of the source

**Testing**: `node --test`, the licence check of spec 001, and one full round on each system from a clean copy

**Target Platform**: Windows x64 and macOS with Apple silicon, built from source by the user

**Project Type**: Source repository of a desktop plugin

**Performance Goals**: None

**Constraints**: No package, no compiled editor, no GitHub release with files; the internal name `dsh-office-live` stays

**Scale/Scope**: 14 requirements; 8 places with the version; 12 links to the first author to check; 3 pictures

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design |
| --- | --- | --- |
| I. Original file | Not touched | Pass. The way back keeps older versions and open reviews |
| II. User decides | Not touched | Pass. The guide says to finish open reviews before the way back |
| III. Local only | Not touched | Pass. The README names the open tool port (D-O11) |
| IV. Chosen model only | Not touched | Pass. The privacy facts are in both README files |
| V. Upstreams and credit | The licence check must pass on the mark | Pass. The credit stays at the top; the links of the credit stay |
| VI. Good guest | The internal name must stay | Pass. No setting of a user changes |
| VII. Two platforms, two languages | All documents in both languages | Pass. The round runs on both systems |
| VIII. Evidence | The README names tested versions only | Pass by plan. A version that was not tested is not in the list |

**Gate result**: Pass, with no deviation. The release gates of the constitution are in [contracts/release.md](contracts/release.md).

## Project Structure

### Documentation (this feature)

```text
specs/006-source-release/
├── spec.md
├── plan.md              # This file
├── research.md
├── data-model.md
├── quickstart.md
├── decisions.md
├── contracts/
│   └── release.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
package.json, package-lock.json   # version, description, links
host/runtime.js                   # version that the plugin tells the editor
locale/en.json, locale/zh.json    # public name in the plugin list
client.js, host/texts/            # public name in the panel
README.md, README.zh.md           # name, credit, source only, tested versions, limits, pictures
CHANGELOG.md, CHANGELOG.zh.md     # entry for 0.5.0 and the line between both projects
docs/INSTALL.md, docs/INSTALL.zh.md   # installation, update, way back, removal
docs/images/en/                   # new: editing, review, version list
CONTRIBUTING.md, CONTRIBUTING.zh.md, CLAUDE.md   # list of places with the version
NOTICE
test/release.test.js              # new: version, name, and links
```

`docs/OFFLINE.txt` and the offline scripts belong to the package of the first author. They keep their version.

**Structure Decision**: No new script. A test is enough, because a wrong version or link must stop a pull request and not
only a release.

## Order of the Work

1. The test for version, name, and links. It fails first.
2. Version, name, and links.
3. README files, guide, and change log.
4. Pictures from the final version, with example data.
5. The full round on each system from a clean copy.
6. The owner reads the README and sets the mark.

## Complexity Tracking

No deviation. The table is empty.
