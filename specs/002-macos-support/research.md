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

- **Decision for macOS**: Make the temporary file with `/bin/cp -p` from the original, write the new content into it,
  compare the original with the expected version, and rename. This took 4 ms.
- **Why it is safe**: The temporary file never has wider rights than the original. A read-only file stops the save at
  the second step, before the original changes, which is what the spec asks for. A folder that permits no new file stops
  it at the first step. Both give a clear message, and the draft stays.
- **Decision for Windows**: Save the access list of the original with `icacls /save`, and restore it on the temporary
  file before the rename. A disk with no access lists has nothing to keep, so the save goes on.
- **Proof on Windows**: A unit test on the Windows test computer sets an own access rule, saves, and compares. The editor
  is not needed. This did not run yet.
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
- **Decision**: An exact match wins. If there is none, compare both names in one Unicode form, and accept only a single
  match. The same rule holds for the draft path that the editor reports. It needs no test for the system.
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
- **Decision**: No change. If macOS still asks a question, the plugin starts the editor with the Chromium switch
  `--use-mock-keychain`, which needs no engine change.
- **Alternatives considered**: Change the `Info.plist` of Electron to hide the icon (breaks its signature).

## R5: Stop the editor

- **Decision**: As now, a normal stop signal when DeepSeek Harness unloads the plugin or ends. New: if the process still
  runs after 3 seconds, the plugin stops it by force.
- **After a crash of DeepSeek Harness**: An editor process can stay. It has its own ports and its own profile folder with
  the process number, and only the page in the panel starts a write, so it blocks nothing and writes no original file.

## R6: Build on the Mac

- **Read**: GenOffice 0.13.0 needs Node.js 22.12 or later and Electron 43.8.8. `build:all` also builds the Excel engine
  with Rust for the processor of the computer. The engine uses the Rust edition 2024. The first author built it with
  rustc 1.97.1.
- **Needed on the Mac**: Git, the command line tools of Xcode, Node.js 24, and Rust. Rust does not come with macOS or with
  the tools of Xcode, so most people must install it first.
- **Decision**: `setup` checks the system, the Node.js version, Git, the compiler, and Rust before it downloads
  something, and names each missing tool with one command to get it. It installs no tool itself.
- **No Apple certificate**: Measured earlier with a small program: a program that was built or downloaded by `npm` on the
  same Mac starts with an ad hoc signature. The real editor did not start yet.

## R7: Connect to DeepSeek Harness

- **Measured**: Version 0.3.0-rc.4 on macOS, the same version that the first author tested, has its profile at the same place
  in the home folder as on Windows.
- **Decision**: Same script. The link type `junction` works on macOS as a normal folder link.

## R8: Work that can go to the first author

- **Decision**: The macOS commits hold only general code and tests. Texts that are only for the fork are in separate
  commits. The line about the change in each file goes out when the owner makes the offer, because it is only true for
  the fork.

## Proof points on the Mac

They need the real editor. None of them ran yet.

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
