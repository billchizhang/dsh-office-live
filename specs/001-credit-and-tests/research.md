# Research: Credit, Licence, and Tests on Two Platforms

Read on 2026-12-23. "Measured" means that it ran on the Mac of the owner or on GitHub.

## R1: How the check knows what the fork changed

- **Decision**: `scripts/fork.json` holds the full ID of the commit that the fork is based on, now
  `2f11366e0239ae5325ada3d97919301d1af80248` (version 0.4.0). The check compares this commit with the working copy and
  first proves that the commit is in the history of `HEAD`.
- **Rationale**: It works in a clone with no second remote, in CI, and with changes that are not committed yet. When the
  fork takes a new version of the first author, the same pull request changes this one line.
- **Alternatives considered**: The merge base with the repository of the first author (needs the network and a second
  remote in each clone). A list of checksums (one more file to maintain, and it says nothing that Git does not know).

## R2: Which files need the line

- **Decision**: A file that exists in the base commit and has different content now. A new file of the fork needs no
  line. A renamed file needs it when its content changed too. `NOTICE` declares its own change in the section of the fork.
- **Rationale**: Section 4(b) of the licence is about modified files. New files are covered by the copyright line.
- **Alternatives considered**: A line in every file of the fork (more noise, no licence need).

## R3: Line endings on Windows

- **Decision**: The check removes carriage returns before it compares `LICENSE` and `NOTICE`.
- **Finding**: `.gitattributes` of the first author already asks for the same line endings on each system.
- **Rationale**: An editor on Windows can still save a file with other line endings. The check then does not report a change
  of the licence that is none.
- **Alternatives considered**: A byte comparison (reports a wrong finding in that case).

## R4: macOS in CI

- **Replaced by D-O19 and D-O21** (owner, 2026-12-23): both systems run on computers of the owner, and nothing runs on GitHub. On
  that day, GitHub had no free Mac for one of the two jobs in four tries. The text below is the first decision.

- **Decision**: Two systems (`windows-latest`, `macos-latest`) times two Node.js versions (22.19.0 and 24.x). A step
  prints the system and fails if macOS is not `arm64`.
- **Rationale**: The runner list of GitHub, read on 2026-12-23, has Apple silicon images for macOS 15 and 26. The
  label `latest` moves with time, so the step checks the fact and not the label. Node.js 24 is what DeepSeek Harness
  0.3.0-rc.4 has inside (24.22.3, measured).
- **Alternatives considered**: One Node.js version on macOS (saves two short jobs, but FR-011 asks for both).

## R5: Do the present tests pass on macOS?

- **Finding** (measured): 24 of 24 passed on an Apple silicon Mac with Node.js 22.14.0. That version is below the
  supported range. The first CI run gives the proof for SC-001.
- **Finding**: The tests already skip nothing by system. Folder links use the type `junction`, which macOS ignores.

## R6: Where the licence check runs

- **Decision**: On each computer of D-O21, in a clone with the full history. (Before D-O21: a step in each job of GitHub.)
- **Rationale**: The repository is small. A step in each job also proves that the check works on Windows.
- **Alternatives considered**: A job on Linux (a third system that the project does not support).

## R7: The workflow is not active on the fork

- **Finding** (measured): GitHub reports 0 workflows for the fork. Only the owner can turn them on, on the Actions page.
  Until then, no result exists. This must be done before the pull request.

## R8: Which working files become public

- **Decision** (D-O14, owner): `.specify/memory/constitution.md`, `specs/`, and `CLAUDE.md`. Nothing else from `.specify/`, and
  nothing from `.claude/`.
- **How**: `.gitignore` leaves out both folders and names the constitution as the one exception. The file is from the first
  author, so it gets the line about the change.
- **Finding**: The specs link to the design plan. Only the owner can open it, so the link shows nothing to others.
- **Finding**: Spec Kit has the MIT licence, which asks for its notice in each copy. With no copy, no notice is needed.
- **Alternatives considered**: Publish the tool files too, with their notice (more files of others in the fork, and an update of
  the tool changes them). Publish nothing (contributors do not see the rules that a pull request must follow).

## R9: The credit is visible with no scroll

- **Finding**: GitHub shows the list of files above the README. The fork has 19 entries at the top level today and gets more, so
  the top of the README is below the first screen of a laptop.
- **Finding**: The "About" text at the side of the page is on the first screen. Today it is the Chinese description of the first
  author, with no credit. GitHub also shows "forked from jtliu0416/dsh-office-live" with a link below the name.
- **Decision**: The credit is at the top of the README (FR-001) and also in the "About" text (SC-003). The text of the README
  stays complete on its own, because it is also read outside GitHub.
- **Alternatives considered**: Only the README (does not meet SC-003). Only the line of GitHub (not in a copy of the source).

## Unknowns

None left.
