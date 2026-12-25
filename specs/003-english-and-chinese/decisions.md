# Decisions: English and Chinese

## D-O12: English throughout

- **Decision** (owner, 2026-12-23): English is added throughout the project.
- **Tier**: A.
- **Effect**: Users get the panel, messages, commands, and guides in English and in Chinese. For contributors, test names, the contributor guide, and the change log are in English. Texts for the model are in English. The scripts for the Windows offline package get English texts too, but no other change.
- **Cost**: More files of the first author change, so a later comparison with their new versions takes more work.

## B-003-1: The panel dictionaries are inside `client.js`

- **Decision** (agent, 2026-12-23): One block for each language in the panel file. Host and script texts are separate files.
- **Tier**: B.
- **Reason**: DeepSeek Harness loads one file for the panel, and the project has no build step. See R2 in
  [research.md](research.md).

## B-003-2: The editor changes its language through its own function

- **Decision** (agent, 2026-12-23): `home:set-language` for a running editor. No engine change.
- **Tier**: B.
- **Reason**: The function exists. Other open pages change at once too, which the spec permits only if no edit is lost.
  Proof point L1 decides.

## B-003-3: A stop word in any language wins

- **Decision** (agent, 2026-12-23): Each request is checked against the words of all languages.
- **Tier**: B.
- **Reason**: The conversation can do small changes too, but a quick edit cannot do large ones.

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) and D-O16 (one pull request with separate commits) are in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
