# Quickstart: Check This Step

## Before you start

- A clone with its history, Node.js 24 (or 22.19 and later), and Git.
- The owner turned on the workflows on the Actions page of the fork.

## 1. Tests and check on your computer

```sh
npm ci --ignore-scripts
node --check client.js
npm test
npm run check:licence
```

Expected: all tests pass, the summary says `skipped 0`, and the licence check ends with no finding.

## 2. The check rejects a broken state (SC-004)

Do each one in a scratch copy of the folder, run `npm run check:licence`, and undo it.

| Change | Expected finding |
| --- | --- |
| Change one word in `LICENSE` | `licence LICENSE` |
| Delete the KnowWork line in `NOTICE` | `notice NOTICE` |
| Change a line in `host/history.js` and add no statement | `statement host/history.js` |

## 3. Both platforms on a pull request (SC-001, SC-002)

Run the checks of [contracts/ci.md](contracts/ci.md) on the Windows computer and on the Mac, with both versions of Node.js.
Expected: they pass in 10 minutes or less on each computer, and nothing runs on GitHub (D-O21). Each result says 24 present tests plus the new ones, and
`skipped 0`.

To see story 2, add a test that fails only on macOS to a scratch copy on the Mac. `npm test` ends with a fault. Without the test, it
passes again.

## 4. The README (SC-003, SC-005)

Open the page of the fork in a window of 1440 x 900. Without a scroll you see the credit in the "About" text and the link
"forked from". Then open `README.md`: the credit with its link is directly below the title, in English and in Chinese.
The owner answers two questions from its text alone: who wrote the base, and does the fork run on macOS today?

## 5. The project rules (SC-006)

```sh
git ls-files .specify .claude specs CLAUDE.md
```

Expected: the constitution, `CLAUDE.md`, and the six folders of specs. Nothing else from `.specify/`, and nothing from
`.claude/`. Then search these files for an email address, a path with a user name, and the names of other projects: no result.
The comment "Sync Impact Report" at the top of the constitution is gone.

## Who does what

The agent does parts 1 to 3 and part 5. The owner does the two questions of part 4.
