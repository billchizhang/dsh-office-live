# Data Model: Review of Agent Changes in PowerPoint

The review, its states, its place on the disk, and the note for the agent are the ones of
[spec 004](../004-word-excel-review/data-model.md). `kind` is `slides`, and each agent call is one batch.

## Batch of a presentation

| Field | Meaning |
| --- | --- |
| `number`, `time`, `before` | As in spec 004 |
| `slides` | List of slides that are different after the call |
| `order` | `true` when the order of the slides is different |
| `shared` | List of changed layouts, themes, and masters: `kind` (`layout`, `theme`, `master`), `part` (its name in the file), and `slides` (IDs of the slides that use it). The master of the notes counts as a master |
| `other` | List of the kinds of other changes: `size` (of the slides or the notes), `fonts` (in the file), `sections` (new, deleted, or with another name), and `other` for all the rest. Each kind is there one time |
| `from`, `to` | Only with a new order: `[id, section]` for each slide in their order, before and after the call. `section` is `null` for a slide in no section |
| `typed` | `true` when the user edited directly before the call, so that the edit is a part of the batch. Then its slides count as edited |

`compareDecks` answers with `after`, the checksums of all slides. The review does not store this list for each batch, because each
batch also has a copy of the lines before it. It stores the checksums only for the slides of the batch (`from` and `to` below).

A slide has a later edit when a batch found something else than the batch before it left behind, or when its checksum in the
present draft is not the last `to`. For a deleted slide this is true when its number is there again: the editor gives the number of
a deleted last slide to the next new one. If the slide is as it was before the first of these batches, nothing goes away, and it does
not count. The order has a later edit in the same way, also when only the section of a slide is another one, or when the user edited
during the call.

Three additions of the editor are not reported, because nothing that was there looks different (B-005-4): the master of the
notes with the first notes, a new table style, and a new author of comments.

## Slide in a batch

| Field | Meaning |
| --- | --- |
| `id` | Number of the slide in the list of slides of the file. It stays when the slide moves |
| `place` | Position that the user sees, from 1. For a deleted slide, the old one |
| `state` | `changed`, `new`, or `deleted` |
| `elements` | IDs of changed and new elements in the file after the call, for the frames. An element in a group counts as a change of its outer group |
| `gone` | Names of deleted elements |
| `notes` | `true` when the speaker notes changed |
| `from`, `to` | Checksum of the slide before and after the call, `null` when it was not there. The panel does not get them |
| `slide` | `true` when something of the full slide changed: background, animation, transition, layout, comments, the order of the elements, or if it is hidden. Also for a part of the slide that the comparison does not know |

For a `new` or `deleted` slide, `elements` and `gone` are empty, and `notes` and `slide` are `false`. The list is in the order
of `place`. A slide with a link to a deleted slide is `changed`, because its link leads to nothing.

The entry in the list shows the places, the count of `elements`, and words for each change with no frame.

## Review of a presentation

These fields are in `review.json`, in addition to the ones of spec 004:

| Field | Meaning |
| --- | --- |
| `print` | Checksum of the parts of the draft (`fingerprint` in [contracts/deck.md](contracts/deck.md)). It shows if the user edited since the last step |
| `deck` | `{ id, sum, section }` for each slide of the draft in its order. The present places of the list come from it. Empty for a file that cannot be compared |
| `last` | `{ print, edited }` from after the last call or **Discard**. When the user goes back to this content, `edited` has its old value again |

## Which batches depend on each other

Batch B depends on an earlier batch A when one of these is true:

- Both changed the same slide.
- A made a new slide that B changed.
- A or B changed the order, and both added, deleted, or moved slides.
- A or B changed a layout, a theme, a master, or another shared part.
- B depends on a batch that depends on A.

| Decision | Effect |
| --- | --- |
| Keep a batch | Only this batch |
| Discard a batch with nothing that depends on it and no later edit on its slides | Only this batch |
| Discard any other batch | The panel names the dependent batches and the slides with later edits. After a confirmation, all of them go back |

## Put slides back

| Slide in the batch | Action |
| --- | --- |
| `changed` | Its content from the copy takes its place |
| `new` | It goes away, with the parts that only it uses |
| `deleted` | It goes back behind the slide that was before it. If this one is gone, behind the nearest earlier one |
| New order | The slides from before get their old order. Slides that are newer stay behind their neighbor |
| Sections | Each slide is in one section. A slide that goes back gets its old section, if its neighbors permit it |

All other slides keep their bytes. `putBack` returns bytes and writes no file. Before it returns, it opens the result and
compares each slide with its source. If one is different, it fails, for example when a link leads to a slide that is not there
any more. The draft then stays as it is, and the panel offers the full copy. `host/review.js` writes the result to a temporary
file first, and then in place of the draft.

If several batches go back one by one, the latest one goes first.
