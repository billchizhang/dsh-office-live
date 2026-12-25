# Contract: Commands

The same commands on both systems. On Windows PowerShell, `npm.cmd` is used as before.

| Command | Result on success | Stops when |
| --- | --- | --- |
| `npm run setup` | The editor is built in `.local/gen` | The system is not supported; a tool is missing (all in one message, before a download); a patch does not fit |
| `npm run setup -- --prepare-only` | Source and patches are ready, nothing is built | As above, but Rust and the compiler are not needed |
| `npm run check` | The state of the profile, and the count of tools of the editor | A file of the build is missing, or the editor does not start |
| `npm run desktop` | The plugin is in the profile, with a backup of the old settings | Another plugin has the same name; DeepSeek Harness never started; the build is not complete |
| `npm run remove:desktop` | The plugin is out of the profile | Another plugin has the same name |

Rules:

- A second run gives the same result and no second entry.
- No command deletes a draft, a history entry, a template, or a file of the workspace.
- No command changes the installed files of DeepSeek Harness.
- An Intel Mac, and a Node.js for Intel on Apple silicon, gets: "Apple silicon and the Node.js for it are needed. This Node.js is
  for Intel processors."
- An old Node.js gets the message with the version that is needed, also from `npm run setup`.
