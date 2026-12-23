# Contract: `host/platform.js`

The only file that reads `process.platform` or `process.arch`. The scripts for the Windows offline package are the
exception.

| Export | Input | Result |
| --- | --- | --- |
| `platform` | | The object for this system ([data model](../data-model.md)) |
| `assertSupported()` | | Nothing, or an error that names the system and what is needed |
| `enginePaths(root)` | Folder of the editor | `{ program, shell }` with full paths |
| `engineFiles` | | List of files that a complete build has |
| `engineEnv(profile)` | Profile folder of the editor | Variables for the temporary folder, or none |
| `missingTools()` | | List of tools that are not there, empty when all are |
| `sibling(file, temp)` | Original and name for a new file | Makes `temp` with the rights of `file`. Fails if it cannot keep them |
| `sameName(a, b)` | Two names or paths | `true` when they are equal in one Unicode form |
| `linkType` | | Kind of folder link for the connection to DeepSeek Harness |

Rules:

- Each function works with a value for the other system in a test, so that a test on macOS can also check the list for
  Windows.
- `sibling` never makes a file that more people can read than the original.
- No function starts a shell. A program gets its arguments as a list.

`test/platform.test.js` fails when another file in `host/`, `client.js`, or a common script reads `process.platform`,
or has `.exe` or `.cmd` in its code.
