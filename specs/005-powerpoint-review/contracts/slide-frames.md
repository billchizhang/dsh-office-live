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
- The label is a text, so that color is not the only sign. One label for each batch on a slide is enough.
- An element that is not there any more gets no frame and causes no error.
- `index` starts at 0. The host calculates it again after each change of the draft.

The panel sends the list when the editor says `genoffice:ready`, and after each new version of the review.

## `dsh:review-goto`

```json
{ "type": "dsh:review-goto", "index": 1 }
```

The editor shows this slide. A number that does not exist does nothing.

## Rules

- A frame is drawn over the page. It is not in the presentation, the print, the slide show, or the undo list.
- A frame takes no click: the user can edit the element below it.
- The frame is different from the one for the present work of the agent, which stays as it is.

## Places in the editor source

| File | Place |
| --- | --- |
| `apps/slides/src/renderer/host-bridge.ts` | Where `genoffice:ai-busy` is received |
| `apps/slides/src/renderer/App.tsx` | Next to the present frame, and at the import of the present frame |

The build stops when a place is missing or there more than once. Each changed file gets a line that says that the fork
changed it, and `NOTICE` names the change.
