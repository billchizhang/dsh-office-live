# Contract: `host/deck.js`

Pure functions. They get and return bytes, read no file, start no program, and need no editor. They do not change their
input. The limits are 128 MB for a file, 256 MB for all unpacked parts, 48 MB for one XML part, and 4,500 parts (B-005-7).

| Function | Input | Result |
| --- | --- | --- |
| `compareDecks(before, after)` | Two presentations | `{ slides, order, shared, other, after }`, see the [data model](../data-model.md). Equal files give an empty result |
| `slideState(deck)` | One presentation | `[{ id, sum, section }]` in the order of the slides. The checksum has all parts that belong to the slide, and not their names |
| `fingerprint(deck)` | One file | A checksum of its parts, from their names, sizes, and check values in the ZIP list. Unpacks nothing and has no limit. The time of a part and the packing do not count. For a file that is no ZIP, the checksum of its bytes |
| `putBack(now, before, batch)` | Present draft, copy, and batch | A new presentation. Fails with a key if the result would not be valid |

They fail with a `Fault` from `host/texts.js`:

| Key | When | What the caller does |
| --- | --- | --- |
| `deck.size` | The file or a part of it is larger than the limits | Only the full copy can go back |
| `deck.invalid` | The file is damaged, or it has an unsafe path, a document type, or an entity | Only the full copy can go back |
| `deck.shared` | `putBack` got a batch with `shared` or `other` | Offer the full copy |
| `deck.linked` | A slide of the result would not be as in its source, with all its parts and links | Offer the full copy |

Rules:

- A part that the function does not know is reported as `other`, and never left out.
- `putBack` changes only the slides of the batch, the list of slides, the links, and the list of content types.
- A slide that goes back has the same parts with the same bytes as in the copy. Only the names of parts can be different.
- No link points to a part that is not there, unless it did so before. No part stays that only the batch used. A part that
  nothing used before stays, because the function does not know it.
- The same content in other bytes, for example with other XML prefixes, is no change.
- `putBack` refuses a batch with `shared` or `other`. The full copy is used for it.

## Actions of the panel

The ones of [spec 004](../../004-word-excel-review/contracts/host-api.md), with these additions:

| Action | New |
| --- | --- |
| `review` | Saves the draft first, so that the places are the present ones. An entry has `slides`, `order`, `shared`, and `other` in place of `kinds`, `count`, and `earlier`. A slide has its present `place`, and `index` for the messages to the editor. A slide that is not there has its old `place` and no `index` |
| `decide` | The question is `confirm: { edits, slides, order, calls }`: `slides` are the present places of slides with later edits, `order` is `true` when the user has a newer order or changed the sections, `calls` are the IDs of the other batches that go back too, and `edits` is `true` when only the full copy can go back and all later edits go away. After a **Discard**, the answer has `reopen: true` with an empty `rest`, and also `saved: true` or `conflict: true` when this was the last decision |
| `reveal` | Refused with `request.action`. The panel sends `dsh:review-goto` of [slide-frames.md](slide-frames.md) |
| All that start a review | `engine.review` when the build of the editor has no frames |
