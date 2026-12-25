# Data Model: macOS Support

No stored data changes. A draft, a history entry, and a template from version 0.4.0 stay valid.

## Platform

One object for the present system, from `host/platform.js`.

| Field | Windows x64 | macOS with Apple silicon |
| --- | --- | --- |
| `id` | `win32-x64` | `darwin-arm64` |
| `supported` | yes | yes |
| Program of the editor | `node_modules/electron/dist/electron.exe` | `node_modules/electron/dist/Electron.app/Contents/MacOS/Electron` |
| Excel engine | `xlsx-sidecar.exe` | `xlsx-sidecar` |
| Clipboard helper | Needed | Not needed |
| Folder link | `junction` | normal link |
| Temporary folder of the editor | In its profile folder, as now | The private one of the user |
| Keep the rights in a save | `robocopy`, then a comparison with `icacls` | `chmod` and `/bin/cp -p`, then a comparison |
| Data folder of the plugin | The rights of the profile folder of the user | Mode `700` |

Each other system, such as an Intel Mac or Linux, has `supported: false` and a text that says why.

## Tool for the build

| Field | Meaning |
| --- | --- |
| `name` | For example "Rust" |
| `test` | A command that ends with 0 when the tool is there |
| `help` | One sentence and one command or link to get it |

All missing tools are in one message.

## Save

The steps of one write, in this order. A fault in a step leaves the original as it was.

1. Compare the original with the last known version (`doc.base`). Different: conflict.
2. Put the old version in the history.
3. Make a temporary file in the same folder **with the rights of the original**.
4. Write the new content into it.
5. Compare the original again.
6. Rename the temporary file to the name of the original. If another program holds the temporary file, wait a moment, and go back
   to step 5, for up to 0.75 seconds.
7. Remove the temporary file if one is left.

Step 3 is the change. The copy that a user makes with "save a copy" is a new file, and it also gets the rights of the
original.

## Name match

| Case | Result |
| --- | --- |
| The names are the same, character by character | Match |
| The disk finds an open file with this name | Match |
| The disk has no file of this name, only the Unicode form is different, and one open file fits | Match |
| More than one open file fits | No match, with a clear message |
| Only the letter case is different | The disk decides, through `realpath` |
