# Contract: Language of a Request

## Panel to host part

Each request to `POST /dsh-office-live/api` can have this header, also an upload of a template:

```text
X-Office-Language: en
```

- The value is the active language of DeepSeek Harness. A missing or unknown value means English.
- It never changes who may send a request. All present checks stay.

An error has this form:

```json
{ "error": "This file is outside the workspace.", "key": "path.outside" }
```

`error` is the text for the user, as before. `key` is new and is there for tests.

## Host part to editor

| When | What |
| --- | --- |
| The editor starts | `GENOFFICE_LANG` has the language of the request that started it |
| A file opens in a different language | One message on the channel `home:set-language`, on the same computer, with the present secret |

If the second one fails, the file still opens, in the old language of the editor. No message is shown, because nothing is
lost.

## Editor to panel

`dsh:polished` and the error of a selection have a key in place of a Chinese sentence:

| Key | Meaning |
| --- | --- |
| `selection.hidden` | The selection has hidden text |
| `selection.empty` | No text that can change |
| `selection.large` | More than 4,000 characters or 40 paragraphs |
| `selection.changed` | The document or the selection changed in the meantime |
| `selection.invalid` | The answer does not fit the paragraphs |
| `selection.failed` | The change could not be applied |
