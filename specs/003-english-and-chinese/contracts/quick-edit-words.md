# Contract: Words for Quick Edits

A request is a quick edit only when all of these are true:

1. The user sent it from a selection.
2. It has 500 characters or fewer.
3. It has a start word for the file type, in any language.
4. It has no stop word for the file type, in any language.

Everything else goes to the conversation. This is the safe side, because the conversation can also do small changes.

## Meaning of the words

The Chinese words stay exactly as in version 0.4.0. The English list has the same meanings:

| Kind | Examples in English |
| --- | --- |
| Start, Word | polish, rewrite, rephrase, shorten, simplify, make it clearer |
| Start, Excel and PowerPoint | the ones above, translate, proofread, fix grammar, fix typos, uppercase, lowercase, trim |
| Stop, scope | whole document, entire sheet, all slides, other file, context |
| Stop, structure | formula, calculate, chart, sort, merge, split, insert, delete row, layout |
| Stop, look | format, color, font, background |
| Stop, answer | explain, analyze, suggest, list, why, compare |
| Stop, review and saving | comment, accept changes, reject changes, do not save, save as |

An English word matches as a full word and in upper or lower case. "Reformat" is not "format" in the middle of a word; it
is in the list by itself.

Word keeps its present difference: "translate" goes to the conversation there.

## Test (`test/requests.test.js`)

A list of at least 20 requests for each language, with the file type and the expected path. It has the examples of the
spec, each start word at least once, each kind of stop word at least once, and mixed requests.
