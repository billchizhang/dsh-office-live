# Contract: `host/deck.js`

Pure functions. They get and return bytes, read no file, start no program, and need no editor. They use the size limits of
the templates for a file and its parts.

| Function | Input | Result |
| --- | --- | --- |
| `compareDecks(before, after)` | Two presentations | `{ slides, order, shared, other, after }`, see the [data model](../data-model.md). Equal files give an empty result |
| `slideState(deck)` | One presentation | The checksum of each slide, with the parts that belong to it |
| `putBack(now, before, batch)` | Present draft, copy, and batch | A new presentation. Fails with a key if the result would not be valid |

Rules:

- A part that the function does not know is reported as `other`, and never left out.
- `putBack` changes only the slides of the batch, the list of slides, the links, and the list of content types.
- A slide that goes back has the same parts with the same bytes as in the copy. Only the names of parts can be different.
- No link points to a part that is not there, and no part stays that nothing uses.
- `putBack` refuses a batch with `shared` or `other`. The full copy is used for it.

## Actions of the panel

The ones of [spec 004](../../004-word-excel-review/contracts/host-api.md), with these additions:

| Action | New |
| --- | --- |
| `review` | An entry has `slides`, `order`, `shared`, and `other` in place of `old` and `new` |
| `decide` | The question can have `calls` (dependent batches) and `slides` (slides with later edits) |
| `reveal` | Not used. The panel sends the message below |
