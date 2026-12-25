# Contract: Texts

## Host part and scripts

`host/texts.js`:

| Export | Result |
| --- | --- |
| `say(language, key, values)` | The text with its values. No text for the language: English. No key: the test fails, and at run time the key is shown |
| `count(language, key, number, values)` | The text for one or for many, with `{count}` |
| `Fault` | An error with `key` and `values`; its `message` is English |
| `explain(error, language)` | The text of an error for a user |
| `languageOf(value)` | `zh` for each form of Chinese, a language that has a dictionary, or `en` |
| `languages` | The names of all dictionaries |

`scripts/language.mjs` has `language`, the language of a command (R8 in [research.md](../research.md)), and `explainFaults()`,
which prints a `Fault` as one sentence in this language and every other error with its stack.

## Panel

The panel registers its dictionaries as `dsh-office-live` with the service `locale` and removes them when it unloads.

## One more language

1. Add `host/texts/<language>.js` and `locale/<language>.json`.
2. Add one block in `client.js`.
3. Add its request words, if quick edits must work in it.

No function changes. The test finds the new files by itself.

## Test (`test/texts.test.js`)

Fails for each of these, and names the key or the line:

- A key that is only in one language, or a different set of values.
- A key that the code uses and no dictionary has, and a key that no code uses.
- A Chinese character outside the places below.

The test looks at `client.js`, `package.json`, `cordis.patch.yml`, `host/`, `scripts/`, `locale/`, `test/`, and the `.cmd` file
in the root.

Chinese characters are permitted in: `host/texts/zh.js`, `locale/zh.json`, the Chinese half of the description in `package.json`, the Chinese block and the Chinese request words
in `client.js` and `host/quick.js`, files with `.zh.` in their name, and example content inside tests.
