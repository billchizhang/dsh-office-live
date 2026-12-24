# Decisions: macOS Support

## D-O4: Apple silicon only

- **Decision** (owner, 2026-12-23): Only Macs with Apple silicon. Intel Macs are not supported.
- **Tier**: A.

## B-002-1: A save copies the rights with a tool of the system

- **Decision** (agent, 2026-12-23): `/bin/cp -p` on macOS and `icacls` on Windows make the temporary file.
- **Tier**: B.
- **Reason**: Node.js alone lost the access list and the Finder tags in a test. See R1 in [research.md](research.md).

## B-002-2: The plugin installs no tool

- **Decision** (agent, 2026-12-23): `setup` names each missing tool and stops. It does not install Rust or Xcode tools.
- **Tier**: B.
- **Reason**: These are large changes to the computer of the user, and they decide on them.

## B-002-3: Names from the agent match in one Unicode form

- **Decision** (agent, 2026-12-23): An exact match wins; after that, a single match in one Unicode form counts.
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
