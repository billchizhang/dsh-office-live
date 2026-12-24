# Feature Specification: Source Release 0.5.0

**Feature Branch**: `006-source-release`

**Created**: 2026-12-23

**Status**: Draft

**Depends on**: Specs 001 to 005. This is step 6 of the plan, made smaller by decision D-O10: the fork publishes source code only.

**Input**: User description: "define specs based on this design doc and remember to update readme and maintain proper open source licensing" — step 6 of [the plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR). Later decision of the owner: "I only mean to maintain this as a GitHub repo in terms of the source code and use it myself".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Go to a version from source and back (Priority: P1)

The owner gets version 0.5.0 from the repository, builds it, and uses it. If it has a fault, they go back to the version from before. Their older versions, templates, and open reviews stay.

**Why this priority**: The owner uses the plugin for real work. A marked version that is known to work is the way back after a bad change.

**Independent Test**: Go from the version before to 0.5.0 and back on a computer with older versions and a template, with only the guide.

**Acceptance Scenarios**:

1. **Given** a copy of the repository, **When** the owner follows the update steps of the guide, **Then** version 0.5.0 runs, and all older versions, templates, and open reviews are there.
2. **Given** version 0.5.0, **When** the owner goes back to the version before, **Then** it runs, and no data is lost.
3. **Given** the plugin of the first author on the same computer, **When** the owner connects the fork, **Then** the message says which one is there and how to remove it, and nothing is removed on its own.

---

### User Story 2 - Know what the repository is (Priority: P2)

A visitor reads the page of the repository. They see the name, what it does, English pictures, whose work it is based on, that it is source code only, and that the owner maintains it for their own use.

**Why this priority**: The repository is public. A visitor must not expect a package or support, and the first author must not get reports about the fork.

**Independent Test**: The owner reads only the page and finds what it is, how to get it, and who wrote the base.

**Acceptance Scenarios**:

1. **Given** the page, **When** a visitor opens it, **Then** they see the public name, "based on DSH Office Live" with a link, and the statement that there is only source code and no promise of support.
2. **Given** the pictures in the README, **When** a visitor looks at them, **Then** they are in English and show only example data.
3. **Given** a visitor who wants a ready package, **When** they read the README, **Then** it leads them to the release of the first author, and says that this one does not have the functions of the fork.

### Edge Cases

- The version before does not know open reviews: the guide says to finish them first. The data stays.
- An error is found after the version is marked: the correction gets a new version. The mark of the old one does not move.
- DeepSeek Harness has a version that was not tested: the README names the tested versions.
- Another person builds the source and passes the result on: `NOTICE` says that they must add the licence texts of the parts in it.

## Requirements *(mandatory)*

### Functional Requirements

**Version**

- **FR-001**: Version 0.5.0 MUST be a mark in the Git history with a change log entry. The fork MUST NOT publish a package or a compiled editor.
- **FR-002**: The change log MUST name the GenOffice version and the tested versions of DeepSeek Harness, macOS, and Windows. It MUST say where the work of the first author ends and the work of the fork begins.
- **FR-003**: The update from the version before and the way back MUST keep documents, older versions, templates, open reviews, and other plugins.
- **FR-004**: The version number MUST be the same in each place that the project guide lists and that the fork still uses.
- **FR-005**: The mark of a version MUST NOT move to a different commit.

**Name**

- **FR-006**: The public name MUST be "DSH MS Office Editor", with the addition "based on DSH Office Live". It MUST be the same in the README files, the panel, and the package data.
- **FR-007**: The internal identifier of the plugin MUST stay, so that present settings, older versions, and templates still work.
- **FR-008**: No text or picture may suggest that the first author, DeepSeek, the makers of GenOffice, or Microsoft made or approved the fork.

**README, documents, and licence**

- **FR-009**: Both README files MUST show the public name, the credit to the first author, the installation from source, the tested versions, the functions, the limits with the open tool port (D-O11), and the privacy facts.
- **FR-010**: Both README files MUST say that the fork has source code only, that the owner maintains it for their own use with no promise of support, and that problems of the fork do not go to the first author.
- **FR-011**: The English README MUST have new English pictures of the editing, the review, and the version list, with example data only.
- **FR-012**: The links in the README files and in the package data MUST lead to the fork, except for the credit and the package of the first author.
- **FR-013**: All rules of spec 001 for the licence MUST hold, and their check MUST pass on the marked commit. `NOTICE` MUST name the five patches from KnowWork and each change of the fork in the editor.
- **FR-014**: `NOTICE` MUST keep the statement that a person who passes on a compiled build must add the notices of its parts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner gets from the version before to 0.5.0 and back with only the guide, and 100% of the older versions and templates are there after each way.
- **SC-002**: On each system, the round of build, installation, three file types, return to an older version, and removal passes from a clean copy of the marked commit.
- **SC-003**: The licence check passes on the marked commit with zero findings.
- **SC-004**: The owner, with only the text of the README, finds within one minute that it is source code only and who wrote the base (D-O17).

## Assumptions

- **Decision D-O8** (owner, 2026-12-23): The public name is "DSH MS Office Editor". `decisions.md` has a note about the Microsoft name in it.
- **Decision D-O10** (owner, 2026-12-23): The fork publishes source code only, and the owner uses it themselves. Thus no Apple Developer membership is needed.
- The scripts of the first author for the Windows offline package stay in the repository. Spec 003 adds English texts to them. The fork does not use or test them.
- The issue page of the fork stays off. The owner can turn it on at any time.
- The round on the Windows x64 computer of the owner is done before the pull request opens (D-O15). The agent does it through a session that the owner starts there (D-O22).
- The owner marks the version. The agent prepares it and stops before that.
- **Decision D-O11** (owner, 2026-12-23): The tool port of the editor stays without a password. This is an accepted limit, and the README names it.
- Out of scope: packages for macOS or Windows, signatures, an installer, an automatic update, and a store or plugin list.
