# Data Model: English and Chinese

No stored data changes.

## Text

| Field | Rule |
| --- | --- |
| Key | English words with points, for example `history.empty`. It describes the place, not the sentence |
| Text | One sentence or label in one language. It can have values such as `{name}` |
| One and many | Two keys with the endings `.one` and `.other`. Chinese has the same text in both |

Rules for all dictionaries of one part:

- The same keys in each language.
- The same values in each language for one key.
- No empty text.

## Dictionary

| Part | Place | Reader |
| --- | --- | --- |
| Panel | `client.js`, one block for each language | User |
| Host part and scripts | `host/texts/<language>.js` | User |
| Plugin list | `locale/<language>.json` | User |
| Agent and model | `host/tools.js`, `host/strategy.js`, `host/polish.js`, only English | Model |

## Language of a text

| Place | Language |
| --- | --- |
| Panel | Active language of DeepSeek Harness, then English |
| Answer of the host part to the panel | Header of the request, then English |
| Error of a tool for the agent | English |
| Script | Language of the system, then English |
| Editor | Language of the panel that opens the file |

## Fault

An error with a key and values. It has an English message for logs and for the agent. The edge of the host part makes the
text for the panel. An error that has no key, for example from the disk, is shown with one general sentence in the language
of the panel and the original message after it.

## Request words

| Field | Meaning |
| --- | --- |
| `start` | Words that ask for a quick edit |
| `stop` | Words that send the request to the conversation |
| `local` | Words for changes with no model, such as "uppercase" and "trim" |

Each file type has its own lists, as today. All languages are checked for each request, and one stop word is enough.
