# Contract: Frames in the PowerPoint Editor

Based on decision D-O13. The messages go from the panel to the page of the editor. The page accepts them only from its parent
window and the fixed origin, as it does for `genoffice:ai-busy`.

## `dsh:review-frames`

```json
{ "type": "dsh:review-frames",
  "slides": [ { "index": 1, "elements": ["e_12", "e_15"], "whole": false, "label": "Agent change 1" } ] }
```

- The list replaces the one from before. An empty list removes all frames.
- Each element gets a frame of its own. `whole` frames the full slide: a new slide, or a change with no element.
- The label is a text, so that color is not the only sign. One label for each batch on a slide is enough: it is at the first
  element of the batch that is there, or at the full slide. It stays on the slide, also when the element is small or at the edge.
- A slide can have more than one entry, one for each batch. An element in two batches has one frame with both labels.
- An element has the ID that `host/deck.js` gives: `e_` and the ID of its own, or the number when it has none. A changed group
  has one frame. An element inside a group also has a frame when the list names it.
- An element that is not there any more gets no frame and causes no error.
- `index` starts at 0. The host calculates it again after each change of the draft, and it sends the list again, because the
  first change of an element also changes its ID.
- Until the next list, a frame stays with its slide when the slides move, and with its element when the element gets a new ID
  (B-005-8).
- Limits: 2,000 entries, 1,000 elements in an entry, and 60 characters for a label. The editor cuts off what is more. It
  ignores an entry with no good `index` and an ID that is no text. If `slides` is no list, the present frames stay.

The panel sends the list when the editor says `genoffice:ready`, and after each new version of the review.

## `dsh:review-goto`

```json
{ "type": "dsh:review-goto", "index": 1 }
```

The editor shows this slide. A number that does not exist, a fraction, and a text do nothing. If the user edits a text at this
moment, the editor saves the text first, as after a click on another slide.

## Rules

- A frame is drawn over the page. It is not in the presentation, the print, the slide show, or the undo list.
- A frame takes no click: the user can edit the element below it.
- The frame is different from the one for the present work of the agent, which stays as it is: a full brown line with white at
  both sides and the label below on the right. The other one has a dashed line and its label above on the left.
- The line and the label have the same size at each zoom, and the frame follows its element during a drag.

## Places in the editor source

| File | Place |
| --- | --- |
| `apps/slides/src/renderer/host-bridge.ts` | Directly after the check of the window and the origin of a message |
| `apps/slides/src/renderer/App.tsx` | Before the present frame |
| Both files | The import, in the first lines, with the line about the fork |

The build stops when a place is missing or there more than once. `scripts/engine-files.mjs` reports an editor with no part for
PowerPoint as an older build (B-005-9). Each changed file gets a line that says that the fork
changed it, and `NOTICE` names the change.
