# Research: macOS Support

Read on 2026-12-23. "Measured" means that it ran on the Mac of the owner (macOS 27.2, Apple silicon). "Read" means
that it comes only from code, so it is an assumption until a proof point confirms it.

## R1: How a save keeps the access rights

Measured with a file that has the rights `600`, a Finder tag, and one entry in its access list:

| Way to write | Rights after | Finder tag | Access list |
| --- | --- | --- | --- |
| Present code (new file, then rename) | **644: all users can read it** | Lost | Lost |
| New file with the same mode | 600 | Lost | Lost |
| `fs.copyFile`, then new content | 600 | Lost | Lost |
| `/bin/cp -p`, then new content | 600 | Kept | Kept |

- **Finding** (measured on 2026-12-23 while building; the first text of this section was wrong): `/bin/cp -p` alone is not safe. In
  a folder that gives its entries to new files, the copy of a `600` file can be read by everyone. It leaves out the inherited
  entries of the original, and it ends with 0 when it cannot keep the owner or the group.
- **Decision for macOS**: Make an empty file with the mode `600`. Give it the inherited entries of the original with `chmod`. Then
  run `/bin/cp -p`, and compare the owner, the group, the mode, and the access list with the original. Different: remove the file and
  stop the save. Then write the new content into it, compare the original with the expected version, and rename. This takes 25 to
  40 ms.
- **Why it is safe**: No content arrives before the rights are right, and the comparison finds what `cp` does not report. A
  read-only file stops the save before the original changes, which is what the spec asks for. A folder that permits no new file
  stops it at the first step. Both give a clear message, and the draft stays.
- **Effect**: A file of another user, or of a group that the user is not in and that has other rights than everyone, cannot be saved
  in place, because its rights cannot be kept. The message says so. The README names this limit (FR-013).
- **Decision for Windows**: Save the access list of the original with `icacls /save`, and restore it on the temporary
  file before the rename. A disk with no access lists has nothing to keep, so the save goes on.
- **Proof on Windows**: A unit test on the Windows test computer sets an own access rule, saves, and compares. The editor
  is not needed. Measured on Windows x64 on 2026-12-23 (a computer of GitHub): a private file, a file with an own entry, and a private
  file in an open folder keep the same entries after a save, a version change, and a copy.
- **Limit on Windows**: A file that was moved from another folder keeps the inherited entries of that folder. Windows cannot give
  such entries to a new file, so they become own entries with the same rights. The same people have access as before, but a later change of
  the rights of the folder does not reach this file.
- **Alternatives considered**: Write directly into the original (not atomic, against Principle I). `File.Replace` of
  .NET through PowerShell (keeps everything, but it is slower, and some company rules block it); it is the second choice
  if the test on Windows fails. The package `dsh-atomic-write` of DeepSeek Harness (sets only a mode and says so).

## R2: Accents and letter case in names

Measured on the disk of this Mac:

- A name with `é` as one character is found when the program asks with two characters, and the other way round.
  `realpath` then returns the form on the disk. The same is true for `NOW.DOCX` and `now.docx`.
- `inside()` already uses `realpath`, so the plugin holds one form for each file.
- **Gap**: `resolveTarget` compares the name from the agent with the stored one, character by character. The agent can
  send the other form of `é`, and then the plugin does not find the open file.
- **Decision**: An exact match wins. If there is none, the disk decides: the open file that the disk finds with this name. Only when
  the disk has no file of this name, compare both names in one Unicode form, and accept only a single match. Without the question to
  the disk, the agent could change the wrong one of two files on Windows whose names differ only in the Unicode form. The same rule holds for the draft path that the editor reports. It needs no test for the system.
- **Alternatives considered**: Change all names to one form (would change names that the user sees).

## R3: Start the editor on macOS

- **Read**: The package `electron` puts the program at `node_modules/electron/dist/Electron.app/Contents/MacOS/Electron`.
- **Read**: GenOffice looks for `xlsx-sidecar` with no `.exe` on macOS. The clipboard helper is used only on Windows. The
  build makes it on both systems, but nothing needs it on the Mac.
- **Decision**: `host/platform.js` gives the program and the list of files for each system.
- **Decision**: On macOS the plugin does not move the folder for temporary files. The system already gives each user a
  private one. Electron puts a socket there, and macOS limits the length of a socket path to about 100 characters. The
  data folder of the plugin plus a long user name can pass this limit.

## R4: Dock icon, window, and keychain

- **Read**: The second patch hides the Dock icon at the first line of the start in the web mode, and it never shows the
  window.
- **Read**: No code of GenOffice uses the keychain function of Electron.
- **First decision**: No change for the icon (replaced below). If macOS asks a keychain question, the plugin starts the editor with the Chromium switch
  `--use-mock-keychain`, which needs no engine change.
- **Measured** (2026-12-23, macOS 27.2.1, real editor): the first line is too late. In three starts, macOS counted the editor as a
  Dock app for 0.3 to 0.6 seconds. With `LSUIElement` in the `Info.plist` of a copy of Electron, it was never a Dock app in three
  starts, and the editor started. The signature of this Electron does not cover `Info.plist` ("not bound"), so the first text of
  this section was wrong that the change breaks it.
- **Decision** (owner, D-O20): `setup` sets `LSUIElement` in the private copy in `.local/gen`. Measured again after it: never a Dock app
  in three starts, and a second `npm run setup` (81 seconds) keeps it.
- **Alternatives considered**: Only the first line of the start, as now (the icon shows for a moment).

## R5: Stop the editor

- **Decision**: As now, a normal stop signal when DeepSeek Harness unloads the plugin or ends. New: if the process still
  runs after 3 seconds, the plugin stops it by force.
- **After a crash of DeepSeek Harness**: An editor process can stay. It has its own ports and its own profile folder with
  the process number, and only the page in the panel starts a write, so it blocks nothing and writes no original file.
- **Measured** (2026-12-23, real editor, a small program in place of DeepSeek Harness): 11 of 11 normal stops left no process, after 0.1
  to 2.1 seconds. When the program was stopped by force, the editor stayed, as expected, and the next start worked.

## R6: Build on the Mac

- **Read**: GenOffice 0.13.0 needs Node.js 22.12 or later and Electron 43.8.8. `build:all` also builds the Excel engine
  with Rust for the processor of the computer. The engine uses the Rust edition 2024. The first author built it with
  rustc 1.97.1.
- **Needed on the Mac**: Git, the command line tools of Xcode, Node.js 24, and Rust. Rust does not come with macOS or with
  the tools of Xcode, so most people must install it first.
- **Decision**: `setup` checks the system, the Node.js version, Git, the compiler, and Rust before it downloads
  something, and names each missing tool with one command to get it. It installs no tool itself.
- **No Apple certificate**: Measured earlier with a small program: a program that was built or downloaded by `npm` on the
  same Mac starts with an ad hoc signature.
- **Measured** (2026-12-23, macOS 27.2.1, Node.js 24.22.3, rustc 1.100.1): all five patches fit. `npm run setup` took 4 minutes and
  15 seconds and used 2.1 GB in `.local/gen`. Rust with the downloaded libraries uses 0.6 GB in the home folder. `npm run check`
  with a test profile counted 28 tools. The editor starts with no certificate.

## R7: Connect to DeepSeek Harness

- **Measured**: Version 0.3.0-rc.4 on macOS, the same version that the first author tested, has its profile at the same place
  in the home folder as on Windows.
- **Decision**: Same script. The link type `junction` works on macOS as a normal folder link.

## R8: Work that can go to the first author

- **Decision**: The macOS commits hold only general code and tests. Texts that are only for the fork are in separate
  commits. The line about the change in each file goes out when the owner makes the offer, because it is only true for
  the fork.

## Proof points on the Mac

They need the real editor. P1 (T009) and P6 (T012) pass. P2 to P5 and P7 are open (T013, T024, T025).

| ID | Must be true | If it fails |
| --- | --- | --- |
| P1 | `npm run setup` ends, and `npm run check` finds the tools of the editor | Correct the build; ask the owner if a patch does not work on macOS |
| P2 | No Dock icon and no window, also not for a moment at the start | Look for a start option; an engine change goes to the owner |
| P3 | No question of the keychain or about permissions | Start with `--use-mock-keychain` |
| P4 | No editor process after 10 of 10 normal quits | Stop by force earlier |
| P5 | Word, Excel, and PowerPoint open the saved files with no repair message | Compare with the same file saved on Windows |
| P6 | Command-S in the panel saves, and the panel gets the message | Send the shortcut through the panel |
| P7 | Fonts of a document with English and Chinese text look right | Name the limit in the README |

## Unknowns

None that block the design. The proof points above decide if the assumptions hold.
