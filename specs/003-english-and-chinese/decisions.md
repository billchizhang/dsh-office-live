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
- **Reason**: The function exists. An open file keeps its language until it opens again, and no edit is lost (proof point L1, passed).

## B-003-3: A stop word in any language wins

- **Decision** (agent, 2026-12-23): Each request is checked against the words of all languages.
- **Tier**: B.
- **Reason**: The conversation can do small changes too, but a quick edit cannot do large ones.

## B-003-4: One English list of stop words for all file types

- **Decision** (agent, 2026-12-23): Word, Excel, and PowerPoint use the same English stop words, with a few more for each
  type. The Chinese lists stay as in version 0.4.0, and they are different for each type.
- **Tier**: B.
- **Reason**: The contract names the kinds of stop words, but no difference between the types except for "translate". A
  stop word that is not necessary only sends a request to the conversation.

## B-003-5: A request for the conversation is in the language of the panel

- **Decision** (agent, 2026-12-23): The sentence that the panel adds to such a request ("Use the Office tools to change…")
  is a text of the panel in both languages.
- **Tier**: B.
- **Reason**: The user sees it as their own message in the conversation. The Chinese sentence does not change.

## B-003-6: The reasons for an unsupported system wait for T028

- **Decision** (agent, 2026-12-23): These messages in `host/platform.js` keep both languages in one text until T028.
- **Tier**: B.
- **Reason**: The commands print them, and T028 gives the commands their language.
- **Done** with T028 (2026-12-23): `platformOf` gives the key of the reason, and each tool the key of its help.

## B-003-7: A command that stops shows one sentence

- **Decision** (agent, 2026-12-23): `scripts/language.mjs` finds the language of the system. A known fault ends a command with
  its sentence in this language and exit code 1. Before, Node.js printed the sentence inside a stack. Every other error still
  shows its stack.
- **Tier**: B.
- **Reason**: The message of a fault is English for logs, so the edge of a command must make the text for the user, as the host
  part does for the panel.

## B-003-8: Two texts of the offline package are in both languages at the same time

- **Decision** (agent, 2026-12-23): The package gets both guides, `README.txt` and `README.zh.txt`. The line of its `.cmd` files
  for a failure is in both languages, one after the other.
- **Tier**: B.
- **Reason**: A `.cmd` file cannot find the language of the system in a simple way, and this line is also there when Electron
  does not start. It was not tested on Windows (D-O10).

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) and D-O16 (one pull request with separate commits) are in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
