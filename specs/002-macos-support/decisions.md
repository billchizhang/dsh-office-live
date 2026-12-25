# Decisions: macOS Support

## D-O4: Apple silicon only

- **Decision** (owner, 2026-12-23): Only Macs with Apple silicon. Intel Macs are not supported.
- **Tier**: A.

## B-002-1: A save copies the rights with a tool of the system

- **Decision** (agent, 2026-12-23): `/bin/cp -p` on macOS and `icacls` on Windows give the temporary file its rights. The plugin then
  compares them with the original, and stops the save when they are different.
- **Tier**: B.
- **Reason**: Node.js alone lost the access list and the Finder tags in a test, and `cp -p` alone can give wider rights with no error. See R1 in
  [research.md](research.md).
- **Changed** (agent, 2026-12-25): On Windows, `robocopy` gives the file its rights, and `icacls` reads them for the comparison. `icacls`
  can set a saved list only with administrator rights, so a private file could not be saved in a normal session.

## B-002-2: The plugin installs no tool

- **Decision** (agent, 2026-12-23): `setup` names each missing tool and stops. It does not install Rust or Xcode tools.
- **Tier**: B.
- **Reason**: These are large changes to the computer of the user, and they decide on them.

## B-002-3: Names from the agent match in one Unicode form

- **Decision** (agent, 2026-12-23): An exact match wins; after that, the file that the disk finds; after that, a single match in one
  Unicode form, if the disk has no file of this name.
- **Tier**: B.
- **Reason**: The agent can write `é` in the other form. See R2.

## B-002-4: The plugin makes its data folder private on its own

- **Decision** (agent, 2026-12-23): On macOS, `data/dsh-office-live` gets the mode `700`, also when it exists with wider rights.
- **Tier**: B.
- **Reason**: The drafts and older versions are copies of private files. Until now, only the rights of the folder of DeepSeek
  Harness protect them, and `DSH_HOME` can lead to another place.

## D-O15: The owner checks the real editor on their Windows computer

- **Decision** (owner, 2026-12-23): For each spec that changes the editor, its start, saving, or the panel, the owner does the
  check on their own Windows x64 computer. This holds for the specs 002 to 006.
- **Tier**: A.
- **When**: After the push of the branch and before the pull request opens. The agent prepares the commands and the files.
- **Rejected**: The Windows computers of GitHub can build the editor, but they cannot show the panel in DeepSeek Harness or
  open a file in Microsoft Office. No check at all would leave Windows untested.
- **Changed by D-O22**: The agent does this check through a session on that computer. The owner starts the session and does only
  what needs a person.

## D-O16: One pull request for each spec, with separate commits

- **Decision** (owner, 2026-12-23): Work that is useful to the first author is in separate commits of the same pull request.
- **Tier**: A. It corrects Principle V of the constitution (version 1.0.1).
- **Effect**: If the owner offers the work (D-O9), these commits go into a new pull request for the first author.

## D-O20: The private copy of Electron is marked as a program with no Dock icon

- **Decision** (owner, 2026-12-23): On macOS, `setup` sets `LSUIElement` in the `Info.plist` of the Electron in `.local/gen`.
- **Tier**: A. It is an engine change that the plan did not name.
- **Reason**: The editor hides its icon with its first line of code, and that is too late: the icon showed for 0.3 to 0.6 seconds at each
  start. FR-004 permits no Dock icon. See R4 in [research.md](research.md).
- **Effect**: Only the copy in `.local/gen` changes. `setup` stops when the file is missing. Windows is not affected.

## B-002-5: An old formula result after an agent change in Excel stays as a known limit until spec 004

- **Finding** (2026-12-23, real editor, direct tool calls): A change by the agent is saved at once, and the editor needs about 1 second
  more to calculate. The file then has the previous result of the formula, and the panel does not show this. `fullCalcOnLoad` is set, so
  Excel shows the right result. Version 0.4.0 has the same order of steps, so this is no effect of the Mac.
- **Decision** (agent): `README.md` names the limit. Spec 004 changes this save step, so the save there waits for the calculation.
- **Tier**: B.
- **Reason**: A second change of the same step in this spec would be replaced a short time later.
