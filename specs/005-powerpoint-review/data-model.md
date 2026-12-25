# Data Model: Review of Agent Changes in PowerPoint

The review, its states, its place on the disk, and the note for the agent are the ones of
[spec 004](../004-word-excel-review/data-model.md). `kind` is `slides`, and each agent call is one batch.

## Batch of a presentation

| Field | Meaning |
| --- | --- |
| `number`, `time`, `before` | As in spec 004 |
| `slides` | List of slides that are different after the call |
| `order` | `true` when the order of the slides is different |
| `shared` | Changed layouts, themes, and masters, each with the slides that use it |
| `other` | Another part of the file changed, for example the size of the slides. Its kind in words, or "other" |
| `after` | A checksum for each slide after the call. A later difference is an edit of the user or of a later batch |

## Slide in a batch

| Field | Meaning |
| --- | --- |
| `id` | Number of the slide in the list of slides of the file. It stays when the slide moves |
| `place` | Position that the user sees, from 1. For a deleted slide, the old one |
| `state` | `changed`, `new`, or `deleted` |
| `elements` | IDs of changed and new elements, for the frames |
| `gone` | Names of deleted elements |
| `notes` | `true` when the speaker notes changed |
| `slide` | `true` when something of the full slide changed: background, animation, or transition |

The entry in the list shows the places, the count of `elements`, and words for each change with no frame.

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

All other slides keep their bytes. The result goes to a temporary file first. If it is not a valid presentation, the draft
stays as it is, and the panel offers the full copy.
