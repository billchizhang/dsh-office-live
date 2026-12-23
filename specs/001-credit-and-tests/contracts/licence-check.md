# Contract: Licence Check

## Command

```sh
npm run check:licence
```

It needs `git` and a clone with its history. It needs no network and changes no file.

| Exit code | Meaning |
| --- | --- |
| 0 | No finding. One line says how many changed files were checked |
| 1 | At least one finding. One line for each: `<rule> <file>: <text>` |
| 2 | The check could not run: no Git, or the base commit is not in the clone. The text says how to get the history |

An unknown state is never reported as a pass.

## Rules

| Rule | Fails when |
| --- | --- |
| `base` | The commit in `scripts/fork.json` is not an ancestor of `HEAD` |
| `licence` | `LICENSE` differs from the base in more than line endings |
| `notice` | A line of `NOTICE` from the base is missing or has a different order, or the copyright line of the fork is missing or not below them |
| `statement` | A changed file has no statement of change ([data model](../data-model.md)) |

Renamed and copied files are found with `git diff -M -C`. Without `-C`, Git shows `README.zh.md` as a new file when a new
`README.md` takes its old name, and a changed text of the first author would have no finding.

If many files that the fork did not touch have a finding, the text says: a new version of the first author was
probably merged, so update `base` in `scripts/fork.json`.

## Function for the tests

`findings({ base, now, moved, record })` in `scripts/licence.mjs`. `base` and `now` are maps from a path to the content of the
file, and `moved` is a map from a new path to the old one. It returns a list of findings for the rules `licence`, `notice`,
and `statement`, and it reads no file and starts no program. The command itself checks the rule `base`, because this needs Git.
`test/licence.test.js` covers: a good case; a changed licence; a removed notice; a changed file with no line; a JSON file that
is not named; Windows line endings; a new file; a deleted file; a renamed file with the same and with changed
content; and a copied file with changed content.
