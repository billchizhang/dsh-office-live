<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# Take part in the development

[Chinese (中文)](CONTRIBUTING.zh.md)

*Most of this page is a translation of the [Chinese guide](CONTRIBUTING.zh.md) by jtliu0416. The parts about the fork are by the fork.*

## Tests on your computer

The plugin uses React from DeepSeek Harness and two packages for templates. The unit tests do not need the editor or a model key.

Windows (PowerShell):

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
```

macOS (Terminal):

```sh
npm ci --ignore-scripts
npm test
```

The tests need no model key and no editor. No test runs on GitHub. Before the merge, the maintainer runs the tests on their own Windows x64 computer and on their own Mac with Apple silicon, with Node.js 22.19.0 and 24.x, and the pull request has the results.

The tests cover the installation and the removal, the limits of the workspace, the separation of conversations, quick edits, older versions, and conflicts. To test with the real editor, first prepare it with the [installation guide](docs/INSTALL.md), and then run `npm.cmd run check` (on a Mac `npm run check`).

## Licence and credit

This fork is based on DSH Office Live by jtliu0416, under the Apache License 2.0. For each change:

1. Do not change `LICENSE`.
2. Keep each present line of `NOTICE` and its order. Text of the fork goes only into its own section at the end.
3. When you change a file of the first author, add one line in the comment form of the file. It must be in the first 5 lines, normally in line 1:

   ```js
   // Changed in 2026 by the fork billchizhang/dsh-office-live
   ```

4. If the file cannot hold a comment, such as JSON or a picture, add its path as a line of its own to the section of the fork in `NOTICE`.
5. A new file of the fork needs no such line. A translation of a text of the first author says at its top that it is one.
6. The copyright line of the fork is only for the changes of the fork. Do not rewrite the Git history of the first author.

Run the check before a pull request:

```sh
npm run check:licence
```

It needs a Git clone with its full history.

## Project rules and specs

The rules of the project are in [constitution.md](.specify/memory/constitution.md). The specs, plans, and tasks of each step are in [specs](specs/). Both are in English. You need no other tool to read them or to run the tests. The commands `/speckit-…` come from [Spec Kit](https://github.com/github/spec-kit) 1.2.5. Its files are not in this repository, so install it yourself if you want to use them.

## Texts and languages

Each text that a user can see is in English and in Chinese. A text for the model needs only English. Test names and comments in the code are in English. Example content in a test can be Chinese. The texts in `host/tools.js` and `host/strategy.js` are still in Chinese. They change to English after a test with a real model.

| Text | Place |
| --- | --- |
| Panel in the right sidebar | `texts` in `client.js`, one block for each language |
| Messages of the host part and of the commands | `host/texts/en.js`, `host/texts/zh.js` |
| Name and description in the list of plugins | `locale/en.json`, `locale/zh.json` |

**Add a text:** Add it with the same key in each language, and use this key in the code. A value such as `{file}` must be the same in each language. For one and many, use two keys with the endings `.one` and `.other`. In Chinese, both have the same text.

- In the panel, use `t('key')`, and for a number `many('key', number)`.
- In the host part, use `throw new Fault('key')`. The user sees the message in the language of the panel that sent the request.
- In a command, use `say(language, 'key')`. `language` comes from `scripts/language.mjs`. Set `DSH_OFFICE_LANG` to `en` or `zh` to choose the language of a command.

**Add a language:** You add only texts and change no function.

1. Add `host/texts/<language>.js` and `locale/<language>.json`.
2. Add one block to `texts` in `client.js`.
3. If requests in this language must start a quick edit, add its words to `words` in `client.js` and to the lists in `host/quick.js`.

`npm test` finds the new files by itself. `test/texts.test.js` fails and names the place when a text is missing, when its values are different, when a key has no use, or when there is Chinese text in another place.

## Where to find what

| File | What it does |
| --- | --- |
| `client.js` | Adds the tab in the right sidebar, opens files, handles selections, shows versions and conflicts |
| `host/index.js` | Start and end of the plugin, local requests, registration of the services in DSH |
| `host/strategy.js`, `host/tools.js` | Register the Office skill, save open files before the AI starts, and give the model its tools |
| `host/polish.js`, `host/quick.js` | Send text to the current model, and change selections in Excel and PowerPoint |
| `host/files.js`, `host/history.js` | Check paths in the workspace, drafts, saving, and older versions |
| `host/review.js` | The review of the changes of the AI: the open changes, the decisions, the copies from before a batch, and the switch |
| `host/slides.js`, `host/deck.js` | The review in PowerPoint: compare two presentations, put single slides back, and find what else a **Discard** takes with it |
| `host/templates.js` | Import Word and PowerPoint templates on the computer, fill placeholders, and create new files |
| `host/texts.js`, `host/texts/` | Find the texts of the host part and of the commands in each language |
| `host/platform.js` | All differences between Windows and macOS |
| `host/runtime.js` | Starts the editor on the computer and connects to its open tabs through MCP |
| `scripts/setup.mjs`, `scripts/upstream.json` | Download the fixed commit, check the patches, and build |
| `scripts/desktop-engine.mjs`, `scripts/dsh-selection.ts` | Fit the editor to the desktop app, and handle Word selections and tracked changes |
| `scripts/dsh-review-docs.ts`, `scripts/dsh-review-sheets.tsx`, `scripts/dsh-review-slides.tsx` | The editor part of the review: list the changes, keep or discard them, mark cells in Excel, and draw frames in PowerPoint. After a change, build again and run `npm run check:review` |
| `scripts/word-blocks.patch`, `scripts/dsh-block-marks.ts` | Repair the tracked changes for deleted and moved paragraphs and tables in Word |
| `scripts/desktop.mjs` | Makes a backup of the DSH desktop profile, changes it, and manages the folder link of the project |
| `scripts/language.mjs` | Finds the language of a command |
| `scripts/package-win.mjs`, `scripts/offline.mjs` | Build the offline package, and check, install, and change versions on a computer |

## Release of a version

A version of the fork is a tag in the Git history and an entry in the change log. The fork publishes no package and no compiled editor.

1. Set the version in `package.json`, `package-lock.json`, `clientInfo` in `host/runtime.js`, `README.md`, `docs/INSTALL.md`, `CHANGELOG.md`, and the Chinese file next to each document. `test/release.test.js` names a place that is missing. `docs/OFFLINE.txt` keeps the version of the package of the first author.
2. Run the tests, the licence check, `npm run check`, `npm run check:review`, and `npm run check:word` from a clean clone, on a Mac with Apple silicon and on a Windows x64 computer. On each one, follow [Update and remove](docs/INSTALL.md#update-and-remove) from the version before to the new one, back, and to the removal, with documents made for tests.
3. Write the systems, the dates, and what ran into the table of tested versions in both README files. Replace "not marked yet" in both change logs with the date.
4. After the merge, the maintainer sets the tag on the merge commit: `git tag -a v0.5.0 -m "DSH MS Office Editor 0.5.0"`, and then `git push origin v0.5.0`. A tag never moves, and nobody deletes it. A correction gets the next version.

## The offline package of the first author

These are the steps of the first author for the offline package for Windows x64. The fork publishes no package.

1. On a clean Windows x64 computer for builds, run `npm.cmd run setup` as in the installation guide. Check the version of GenOffice and the version of the plugin.
2. Run `npm.cmd test`, `npm.cmd run check`, and `npm.cmd run package:win`. The package script removes the paths of your computer from the native parts, collects the licences of other projects, and makes a list with a checksum for each file. The first build can download packages for Rust.
3. Check the ZIP and its SHA-256 file in `dist`. Unpack the ZIP into a clean folder outside the project. With a temporary DSH profile, test the installation, a second installation, opening and saving three test files, and the removal. Before the release, make sure that the package contains no keys, user paths, logs, or test documents.
4. Make a version tag for the commit that you tested. Upload the ZIP and its `.sha256` file with the same name to GitHub Releases. Write down the commit of the editor and the versions of DSH that work, and update the download links. Never replace a published version with another file of the same name.

## Change the version of GenOffice

When you update the editor, check the commit, the order of the patches, the Git blob IDs, and the SHA-256 checksums in [scripts/upstream.json](scripts/upstream.json). Test `npm.cmd run setup -- --prepare-only` in an empty folder, and then run the full build. After that, run `npm.cmd run check:word`, which checks that deleted and moved paragraphs in Word can still be accepted and rejected, and `npm.cmd run check:review`, which checks the review in the real editor with made-up files. If GenOffice has repaired this fault itself, delete `scripts/word-blocks.patch`. Never change the installed files of DSH by hand.

## Before you open a pull request

- With documents made for tests, check tracked changes in Word, the protection of formulas in Excel, and that PowerPoint changes the right element. Test one change from outside and one restore of an older version.
- If you changed the connection to the desktop app, name the version of DSH and the platform. Say for each result if it came from a real model, a mock model, or a direct call of an editing tool.
- Keep `.local/`, the source code and program files of the editor, real documents, and keys out of the repository. Use only test data without private information in screenshots.
- When you report a problem, include the shortest steps that show it, and the result that you expected. For a problem of privacy or security, first remove passwords, keys, paths, and the text of documents.
