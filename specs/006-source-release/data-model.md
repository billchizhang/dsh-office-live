# Data Model: Source Release 0.5.0

No stored data changes.

## Version

`0.5.0` is the same in each of these places:

| Place | Form |
| --- | --- |
| `package.json`, `package-lock.json` | `version` |
| `host/runtime.js` | Version that the plugin tells the editor |
| `README.md`, `README.zh.md` | Present version |
| `docs/INSTALL.md`, `docs/INSTALL.zh.md` | Version in the commands |
| `CHANGELOG.md`, `CHANGELOG.zh.md` | First entry |

`docs/OFFLINE.txt` and `docs/OFFLINE.zh.txt` keep the version of the package of the first author.

## Entry in the change log

| Part | Content |
| --- | --- |
| Head | Version and date |
| Line between the projects | "Up to 0.4.0: work of the first author. From 0.5.0: work of the fork" |
| Changes | macOS, two languages, review in three file types, correct access rights after a save |
| Versions | GenOffice commit, and the tested versions of DeepSeek Harness, macOS, and Windows |
| Known limits | Short list with a link to the README |

## Tested versions

A table in the README. A line has: system with its version, version of DeepSeek Harness, date, and what ran. Only a round
that passed gets a line. A system with no passed round is named as "not tested".

## Link

| Kind | Leads to |
| --- | --- |
| Credit, licence text, package of the first author | First author |
| Change log up to 0.4.0 | First author |
| Clone, source, guide, pictures | Fork |
| Problem reports | No link. One sentence says that there is no promise of support |
