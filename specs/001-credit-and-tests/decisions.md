# Decisions: Credit, Licence, and Tests on Two Platforms

## D-O7: Name in the copyright line

- **Decision** (owner, 2026-12-23): "Copyright 2026 billchizhang".
- **Tier**: A.
- **How it follows the Apache License 2.0**:
  - Section 4(a): `LICENSE` stays with no change.
  - Section 4(b): each changed file says at its top that the fork changed it. `NOTICE` names a changed file that cannot hold a comment.
  - Section 4(c): all notices of the first author, GenOffice, KnowWork, and DeepSeek Harness stay.
  - Section 4(d): the text of `NOTICE` stays, and the lines of the fork are an addition below it.
  - The last part of section 4 permits an own copyright line for own changes. The line of the fork is only for those.

## D-O14: Which working files are public

- **Decision** (owner, 2026-12-23): The constitution, the six specs, and `CLAUDE.md` go into the public repository, with no
  details about the computer of the owner. The files of the Spec Kit tool stay out of it.
- **Tier**: A. A published file can be copied by others and cannot be taken back.
- **Reason**: Contributors and a second computer get the rules and the plans. The Spec Kit files have the MIT licence, so
  publishing them would need one more notice.
- **Effect**: A new copy of the repository needs an own installation of Spec Kit, version 1.2.5, for its commands. Reading the
  rules and running the tests need nothing.

## B-001-1: The base commit is in one file

- **Decision** (agent, 2026-12-23): `scripts/fork.json` names the commit that the fork is based on. The licence check
  compares with it.
- **Tier**: B.
- **Reason**: It needs no network and no second remote. See R1 in [research.md](research.md).

## B-001-2: The licence check is a command of its own

- **Decision** (agent, 2026-12-23): `npm run check:licence` is separate from `npm test`.
- **Tier**: B.
- **Reason**: The check needs the Git history. The unit tests must also run in a copy that has none.

## B-001-3: The credit is also in the "About" text on GitHub

- **Decision** (agent, 2026-12-23): "Based on DSH Office Live by jtliu0416" is at the top of the README and in the "About" text.
- **Tier**: B. The change of the text on GitHub needs the permission of the owner, because it is a setting of their repository.
- **Reason**: GitHub shows the list of files above the README, so the README alone is not on the first screen. See R9 in
  [research.md](research.md).

## D-O17: One check by the owner in place of outside testers

- **Decision** (owner, 2026-12-23): Where a spec asked for persons from outside, the owner does one check. This holds for the
  specs 001, 003, 004, 005, and 006.
- **Tier**: A. It changes the condition for a merge.
- **Reason**: The owner is the only planned user. To find other persons would delay each merge.
- **Accepted effect**: The owner knows the project, so a text that confuses a new reader can stay unseen.

## D-O19: Mac checks run on the Mac of the owner

- **Decision** (owner, 2026-12-23): Each check that needs a Mac runs on the Mac of the owner, not on a runner of GitHub. This holds
  for all specs. GitHub runs only the Windows checks.
- **Tier**: A. It changes the condition for a merge and a rule of the constitution.
- **Reason**: GitHub had no free Mac for one of the two macOS jobs in four tries, and each try ended as failed after 15 minutes. The
  same checks take a few seconds on the Mac of the owner.
- **Effect**: The pull request has the macOS result, with the commit, as text. A merge needs both results.
- **Accepted effect**: GitHub does not stop a merge when the macOS result is missing. A contributor with no Mac waits for the owner.

## D-O21: Windows checks run on the computer of the owner too

- **Decision** (owner, 2026-12-23): Each check that needs Windows or a Mac runs on a physical computer of the owner. No check runs on
  GitHub. This holds for all specs.
- **Tier**: A. It changes the condition for a merge and a rule of the constitution.
- **Correction**: D-O19 also says that GitHub runs the Windows checks. That part was an assumption of the agent, not a decision of
  the owner, and it is no longer valid.
- **Effect**: The workflow file is removed. The pull request has the results of both systems, with the commit, as text.
- **Accepted effect**: GitHub shows no test result and does not stop a merge.

## D-O22: The agent reaches the Windows computer through a session there

- **Decision** (owner, 2026-12-23): The owner starts a session of the coding agent on their Windows x64 computer and connects it
  with remote control. The agent sends the checks to this session.
- **Tier**: A. It gives the agent access to one more computer.
- **Reason**: The computer needs no open network port, and the session can also use the real editor.
- **Rejected**: A login with SSH opens a port. Commands that the owner copies by hand cost their time for each change.
- **Effect**: It changes who does the check of D-O15. Without the session, the pull request names the Windows checks as not run.

## D-O22: The agent reaches the Windows computer through a session there

- **Decision** (owner, 2026-12-23): The owner starts a session of the coding agent on their Windows x64 computer and connects it
  with remote control. The agent sends the checks to this session.
- **Tier**: A. It gives the agent access to one more computer.
- **Reason**: The computer needs no open network port, and the session can also use the real editor.
- **Rejected**: A login with SSH opens a port. Commands that the owner copies by hand cost their time for each change.
- **Effect**: It changes who does the check of D-O15. Without the session, the pull request names the Windows checks as not run.
