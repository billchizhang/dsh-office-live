# Research: Source Release 0.5.0

Read on 2026-12-23.

## R1: The way to a version and back

- **Finding**: The connection script connects one folder with DeepSeek Harness and refuses a second folder with the same
  plugin name. The editor is built in `.local/gen` of its folder.
- **Finding**: `setup` of version 0.4.0 compares only the GenOffice commit and the five patches. In a folder with the editor of
  0.5.0 it finds no difference. It puts back its own file for the selection and leaves the later changes of the fork in the
  editor source. The result is a mix of both versions that nobody tested.
- **Decision**: One folder for each version, made with `git clone --branch <tag>` (B-006-3; first planned with `git worktree`). To change the version: quit DeepSeek Harness, remove
  the connection in the one folder, and connect the other one. The way back needs no new build.
- **Cost**: Each folder has its own built editor and needs several GB. The guide says how to delete an old folder.
- **Alternatives considered**: One folder and `git checkout` (needs a new build each time, and the way back has the problem
  above).

## R2: Which version is "the version before" on a Mac?

- **Finding**: Version 0.4.0 does not run on macOS. On the Mac of the owner there is no older version to go back to.
- **Decision**: On Windows, the round starts from version 0.4.0. On the Mac, it starts from the commit that ends spec 003,
  the last state with no review. Both have older versions and templates in the same data folder.
- **Alternatives considered**: An own version 0.4.x for macOS (a second release with no user).

## R3: Data

- **Finding**: Drafts, older versions, and templates are in the data folder of DeepSeek Harness and not in the source folder.
- **Finding**: Version 0.4.0 does not know `reviews/` and `settings.json` and leaves them alone. An open review stays there and
  continues when the user comes back to 0.5.0. If the original changed in between, the conflict rule of spec 004 holds.
- **Decision**: The guide says to finish open reviews before the way back, because the older version cannot show them.

## R4: Name and identifier

- **Decision**: "DSH MS Office Editor", with "based on DSH Office Live", in the README files, the plugin list, the panel, and
  the description in `package.json`. The field `name` in `package.json`, the address of the host part, and the data folder
  keep `dsh-office-live`.
- **Rationale**: Settings, older versions, and templates find their place through the internal name (FR-007).

## R5: Links

- **Finding**: These files have links to the first author: `README.md` (5), `CHANGELOG.md` (3), `package.json` (3),
  `docs/INSTALL.md` (2), and `docs/OFFLINE.txt` (1).
- **Decision**: Three kinds. The credit and the package of the first author stay. Entries of the change log up to 0.4.0 stay,
  because they are about their releases. All others lead to the fork.
- **Decision**: `bugs` in `package.json` leaves the file, because the issue page of the fork is off and problems of the fork do
  not go to the first author.

## R6: The mark

- **Decision**: An annotated Git tag `v0.5.0` on the merge commit, made by the owner. No GitHub release page with files.
- **Effect**: GitHub offers a download of the source for each tag. This is source code, so D-O10 holds.
- **Decision**: An error after the mark gets 0.5.1. No script deletes or moves a tag.

## R7: Pictures

- **Decision**: Three pictures in `docs/images/en/`, taken on the Mac from the final version, with documents made for this. No
  account name, no path with a user name, and no other window is in them. The Chinese pictures of the first author stay in the
  Chinese README until new ones exist.

## Unknowns

None left.
