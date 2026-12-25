# Quickstart: Check macOS Support

Use a copy of the profile or a test profile (`DSH_HOME`) and made-up documents.

## Tools on the Mac

Node.js 24, Git, the command line tools of Xcode, and Rust. Keep 10 GB of free space until a build measures the real
need.

```sh
node --version && git --version && xcode-select -p && rustc -vV
```

## 1. Without the editor, on both systems

```sh
npm ci --ignore-scripts
npm test
```

Expected: all tests pass. On the Mac none is skipped. On Windows 6 are always skipped, because they check file rights that
only macOS has. New tests cover a private file (`600`), an access list, a Finder tag, a
read-only file, `Résumé.docx` in both forms, a link that leaves the workspace, and an own access rule on Windows.

## 2. Build and connect

```sh
npm run setup
npm run check
# Quit DeepSeek Harness first.
npm run desktop
```

Expected: the check counts the tools of the editor, and the Office button is in a local conversation after a restart.
Run `npm run desktop` a second time: it changes nothing.

## 3. The seven points on the Mac (SC-001)

1. The Office button is there, and a Word, an Excel, and a PowerPoint file open.
2. Edit and save each file, also with Command-S.
3. Open each one in Microsoft Office. No repair message (SC-002).
4. Ask the agent for one change in each file, and make one quick edit.
5. Go back to an older version.
6. No second Dock icon, no window, and no keychain question.
7. Quit. `pgrep -fl "\.local/gen"` finds nothing. Do this 10 times (SC-005).

Also check the other functions of version 0.4.0 (FR-002): fill a template, edit with a tool of the agent on a file that is not
open, and solve one conflict in each of the three ways.

## 4. Rights of a file (SC-003)

```sh
chmod 600 private.docx && stat -f '%Lp' private.docx
```

Save it in the panel, go back to an older version, and look again after each one. Expected: `600` each time.

## 5. Windows after the change (SC-006)

Before the pull request opens, from the pushed branch.

On Windows x64: `npm.cmd test`, `npm.cmd run setup`, `npm.cmd run check`, then open, edit, and save three files.

## 6. The guide (SC-004)

An agent with no knowledge of the project follows only `docs/INSTALL.md` from a clean copy to an open document.
Each step that is missing goes into the guide.

## Who does what

The agent does parts 1, 2, and 4, and prepares part 3. It asks before it installs Rust. The owner does part 3, because it
is the acceptance. The agent does part 5 and the tests of part 1 on the
Windows x64 computer of the owner, through a session that the owner starts there (D-O15, D-O21, D-O22).
