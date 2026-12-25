# Contract: `host/platform.js`

The only file that reads `process.platform` or `process.arch`. The scripts for the Windows offline package are the
exception.

| Export | Input | Result |
| --- | --- | --- |
| `platform` | | The object for this system ([data model](../data-model.md)) |
| `assertSupported()` | | Nothing, or an error that names the system and what is needed |
| `enginePaths(root)` | Folder of the editor | `{ program, shell }` with full paths |
| `hideProgram(root)` | Folder of the editor | Marks the program as one with no Dock icon on macOS. Fails when the file is missing. Does nothing on Windows |
| `engineFiles` | | List of files that a complete build has |
| `engineEnv(profile)` | Profile folder of the editor | Variables for the temporary folder, or none |
| `missingTools()` | | List of tools that are not there, empty when all are |
| `platformOf(id)` | For example `win32-x64` | The object for a named system, for the tests |
| `sibling(file, temp, { copy })` | Original and name for a new file | Makes `temp` with the rights of `file`, and returns it open and empty. The caller writes to it and closes it. Fails if it cannot keep the rights. With `copy`, the new file belongs to the user |
| `discard(temp)` | A file that `sibling` made | Removes it, also when its rights forbid this |
| `move(from, to, check)` | Two paths on one disk | Gives the file its new name. While another program holds the file, it tries again for up to 0.75 seconds. `check` runs before each try, and its fault ends the tries |
| `privateFolder(folder)` | The data folder of the plugin | Makes it, with the mode `700` on macOS. Does nothing on Windows |
| `sameName(a, b)` | Two names or paths | `true` when they are equal in one Unicode form |
| `linkType` | | Kind of folder link for the connection to DeepSeek Harness |

Rules:

- Each function works with a value for the other system in a test, so that a test on macOS can also check the list for
  Windows.
- `sibling` never makes a file that more people can read than the original. It sets the inherited entries before any content
  arrives, and it compares the rights after the copy, because `cp -p` does not report a right that it left out.
- On Windows, `sibling` puts the new file into a folder of its own for a moment, and an empty file holds its name. It never replaces
  or removes a file of another program.
- No function starts a shell. A program gets its arguments as a list.

`test/platform.test.js` fails when another file in `host/`, `client.js`, or a common script reads `process.platform`,
or has `.exe` or `.cmd` in its code.
