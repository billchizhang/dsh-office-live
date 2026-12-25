# Contract: Release of a Version

## Before the mark

All of these are true for the same content. The pull request has the result of each one. After the merge, `git rev-parse
<commit>^{tree}` gives the same value for the merge commit and for the commit that was tested. If it does not, the gates run
again on the merge commit.

| Gate | How |
| --- | --- |
| Tests pass on both systems and both Node.js versions | The runs on the Windows computer and on the Mac of the owner (D-O21) |
| Licence check has no finding | `npm run check:licence` |
| Version, name, and links are correct | `test/release.test.js` |
| The editor builds from a clean copy on both systems | `npm run setup`, `npm run check` |
| The review works with the real editor | `npm run check:review` |
| The round of the [quickstart](../quickstart.md) passed on both systems | Written result with versions and dates |
| Files open in Microsoft Office with no repair message | Written result |
| No document, key, name of a user, or compiled file is in the commit | `git ls-files` and a look at the pictures |

A gate that did not run is named as "not run". The owner decides if the version waits for it.

## The mark

The owner does this, or tells the agent to do it for this one version:

```sh
git tag -a v0.5.0 -m "DSH MS Office Editor 0.5.0"
git push origin v0.5.0
```

A tag never moves, and nobody deletes it. A correction gets the next version.

## Test (`test/release.test.js`)

Fails when:

- A place in the [data model](../data-model.md) has a different version.
- The public name or "based on DSH Office Live" is missing in a README file, the plugin list, or `package.json`.
- The internal name `dsh-office-live` changed in `package.json`, the host part, or the panel.
- A link to the first author is not one of the permitted kinds.
- A README file does not have the sentences about source code only, support, and the open tool port.
- `NOTICE` does not name one of the five patches or a file that the fork adds to the editor.
- A document links to a file or a picture that is not there, or the English README shows a picture that is not English.

Before the tag, the entry of the change log says "not marked yet" in place of the date, and a note at the clone commands says that
there is no tag yet. The last pull request before the tag puts the date in and takes the notes out.
