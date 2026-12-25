# Research: English and Chinese

Read on 2026-12-23 in DeepSeek Harness 0.3.0-rc.4 (the installed app) and in the pinned GenOffice. "Read" is an
assumption until it runs.

## R1: The language service of DeepSeek Harness

- **Read**: The package `dsh-client-locale` gives plugins the service `locale`:
  - `register(name, { en, zh })` adds the dictionaries of a plugin. It returns a function that removes them.
  - `bind(name)` returns a function that finds a text by its key and fills in values such as `{name}`.
  - `getSnapshot().active` is the active language, and `subscribe` tells about a change.
  - For a language with no dictionary, it uses the fallback of that language and then English. This is FR-002.
  - It does not choose between one and many.
- **Decision**: The panel lists `locale` in its services and uses these functions. For one and many it has two keys.
- **Alternatives considered**: An own language setting (against FR-002). Reading the language of the page (gives no
  message when it changes).

## R2: Where the texts live

- **Decision**: Panel texts are in `client.js`, in one block for each language. Host and script texts are in
  `host/texts/en.js` and `host/texts/zh.js`. Title and description for the plugin list are in `locale/*.json`.
- **Rationale**: DeepSeek Harness loads only `client.js` for the panel. If the panel got its texts by a request, it
  would show keys until the answer comes, and forever when the host part has a fault.
- **Read**: DeepSeek Harness takes `meta.title` and `meta.description` from `locale/<language>.json`, and English is the
  fallback. Both files exist since version 0.3.0.

## R3: The language of the host part

- **Decision**: The panel sends the header `X-Office-Language`. The host part throws an error with a key and values, and
  the text is made at the edge: for the panel in its language, for the agent in English.
- **Rationale**: Several windows can have different languages, so the host part must not remember one.
- **Alternatives considered**: Read the setting on the host side (it is empty when the user never selected a language).

## R4: The language of the editor

- **Read**: `GENOFFICE_LANG` sets the language at the start and wins over the settings. The editor has 23 languages.
- **Read**: The editor has the channel `home:set-language`, which its own home page uses. It changes the language of a
  running editor. The web mode offers this channel to each connection that has the secret.
- **Decision**: Start with `GENOFFICE_LANG`. If a file opens later in a different language, the host part connects to the
  editor on the same computer with the present secret, sends `home:set-language`, and disconnects.
- **Measured** (2026-12-23, real editor on macOS): A file that is open keeps its menus in the old language until it opens again. A file
  that opens after the change has the new language. The first text of this section said that open pages change at once; that was wrong.
- **If it fails**: Start the editor again when no file is open, and otherwise change with the next start.
- **Alternatives considered**: A new engine change that reads the language from the page address (option 3; not needed).

## R5: Words for quick edits

- **Finding**: The words that start a quick edit exist in Chinese and in part in English. The words that send a request to
  the conversation exist only in Chinese. So "translate the whole document" starts a quick edit today when it must not.
- **Finding**: No present test covers these rules, because no test loads `client.js`.
- **Decision**: One table with start words and stop words for each language. A request is checked against all languages. A
  stop word in any language wins.
- **Decision**: Tests load `client.js` with a small stand-in for the loader of DeepSeek Harness. The present Chinese
  behavior is written down in tests first.

## R6: Texts for the agent

- **Decision**: One English version for tool descriptions, rules, and the quick-edit instruction. One more sentence: answer
  in the language of the user, and keep the language of the document unless the user asks for a translation.
- **Proof**: The same 6 tasks in English and in Chinese with a real model (SC-005), before and after the change.

## R7: Messages from the Word part in the editor

- **Finding**: `scripts/dsh-selection.ts` and one line in `scripts/desktop-engine.mjs` send Chinese sentences to the panel.
- **Decision**: They send a short key, and the panel has the text. This needs one new build of the editor.

## R8: Scripts

- **Decision**: The language is the first of these that is set: `DSH_OFFICE_LANG`, `LC_ALL`, `LC_MESSAGES`, `LANG`, and the
  language that Node.js reports. Chinese gives Chinese, and everything else gives English.
- **Decision**: The offline scripts of the first author get texts from the same dictionaries. Their steps do not change.
  They are not tested (D-O10), and the pull request says so.

## R9: Documents and the history of the first author

- **Decision**: `git mv README.md README.zh.md` in one commit, and the English `README.md` in the next. The same for the
  installation guide, the offline guide, the contributor guide, and the change log.
- **Rationale**: Git finds the history of the Chinese file under its new name. The English file says at its top that it is
  a translation of the text of the first author.

## R10: Other places with a language

- Dates use the language of the panel in place of `zh-CN`.
- The name of a copy is `-copy-` in English and `-副本-` in Chinese. Present files keep their names.
- The author name for edits of the user is "Me" in English and "我" in Chinese. The name of the agent stays `DSH (AI)`.
- Labels in the version list come from the stored reason, not from a stored text, so old versions get English labels too.

## Proof points

| ID | Must be true | If it fails |
| --- | --- | --- |
| L1 | A change of the language with an edited open file loses no edit | Change the editor only when no file is open. **Passed** 2026-12-23: the edit stays, is still "not saved", and can be saved |
| L2 | The menus of all three editors are in English | Name the gap in the README. **Passed** 2026-12-23: no Chinese text in the main view of the three editors |
| L3 | A long English text wraps in a panel of 320 pixels, and no button is cut off | Shorten the text. **Passed** 2026-12-23: 8 views in each language with the real panel, React, host part, and editor in Chrome; DeepSeek Harness itself is still to do |
| L4 | A real model does the 6 tasks for both languages | Correct the tool texts. **Passed** 2026-12-24: 12 of 12 with DeepSeek-V4.1-Flash in DeepSeek Harness 0.3.0-rc.4 on macOS |

## Unknowns

None left.
