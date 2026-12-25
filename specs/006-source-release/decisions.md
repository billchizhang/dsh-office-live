# Decisions: Source Release 0.5.0

## D-O8: Public name

- **Decision** (owner, 2026-12-23): "DSH MS Office Editor", with the addition "based on DSH Office Live".
- **Tier**: A.
- **Note**: The [trademark rules of Microsoft](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks) say: "Don't use Microsoft's Brand Assets in the name of your business, product, service, app". They count names of Microsoft products as brand assets. They do not mention the short form "MS". They permit a true statement next to the name, such as "works with". With source code only and one user, little depends on the name, but the repository is public. The owner can change it at any time.

## D-O10: Source code only

- **Decision** (owner, 2026-12-23): The fork is a source repository that the owner maintains and uses themselves. It publishes no package and no compiled editor.
- **Tier**: A.
- **Reason**: The owner builds from source. macOS does not ask for an Apple signature for a program that was built on the same Mac.
- **Effect**: The macOS and Windows packages, the Apple signature, the installer test by a second person, and the page for problem reports leave step 6 of the plan. The licence rules stay, because the source code is public.

## D-O11: No password on the tool port of the editor

- **Decision** (owner, 2026-12-23): The port stays as it is. The README names it as a limit.
- **Tier**: A.
- **Reason**: The plugin runs in a local installation of DSH with one user. The port accepts connections only from the same computer and refuses requests from websites. Most programs that could connect can change the files of the user directly.
- **Accepted effect**: A change through this port looks like an edit of the user. The panel shows no conflict for it, and the review of spec 004 does not list it. The older version is in the version list.
- **Look at it again** when several people have accounts on the computer, or when another app includes the plugin.

## B-006-1: The round on the Mac starts from the end of spec 003

- **Decision** (agent, 2026-12-23): Version 0.4.0 does not run on macOS. On the Mac, "the version before" is the merge commit
  of spec 003. On Windows, it is version 0.4.0.
- **Tier**: B.
- **Reason**: It is the last state with no review, so it tests the same change of the data. See R2 in
  [research.md](research.md).

## B-006-2: One folder for each version

- **Decision** (agent, 2026-12-23): `git worktree` for each version, and the connection changes between the folders.
- **Tier**: B.
- **Reason**: The way back needs no new build, and an old version never uses the editor of a new one. See R1.

## B-006-3: A clone in place of a Git worktree for each version

- **Decision** (agent, 2026-12-24): The guide makes the folder of a version with `git clone --branch v0.5.0`. This replaces
  `git worktree` in B-006-2. One folder for each version stays.
- **Tier**: B.
- **Reason**: A worktree needs the first folder for ever, so a user who deletes the old folder breaks the new one. The old
  folder can also be a clone of the first author's repository, which has no tag of the fork. A clone has none of these problems
  and takes a few MB more.

## B-006-4: A way out when the connected folder is gone

- **Decision** (agent, 2026-12-24): When the folder of the connected plugin does not exist any more, `npm run remove:desktop`
  in another folder removes the dead connection. While that folder exists, only its own command removes it.
- **Tier**: B.
- **Reason**: The guide says how to delete an old folder. A user who deletes the wrong one cannot run its command any more.

## B-006-5: The offline package leaves the README

- **Decision** (agent, 2026-12-24): The README leads to the package of the first author in one paragraph. The installation steps
  of the package stay in `docs/INSTALL.md`, and the news of 0.4.0 stay in the change log.
- **Tier**: B.
- **Reason**: A visitor of the fork saw a large download link to a package without the functions of the fork (FR-010).

## B-006-6: The name in the panel

- **Decision** (agent, 2026-12-24): The public name and "based on DSH Office Live" are at the bottom of the file list and in the
  list of plugins. The button and the tab keep the short word "Office".
- **Tier**: B.
- **Reason**: The button is in the head of each conversation and has little room.

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) is in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
