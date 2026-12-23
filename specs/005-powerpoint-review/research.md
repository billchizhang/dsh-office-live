# Research: Review of Agent Changes in PowerPoint

Read on 2026-12-23 in the pinned GenOffice with its five patches. The editor did not run for this. "Read" is an assumption
until its proof point confirms it.

## R1: What did the agent change?

- **Decision**: The host compares the copy from before the call with the saved draft from after it. It does not depend on
  the answer of the tool.
- **How**: A slide is found again by its number in the list of slides of the file, which stays with the slide when it moves.
  Slides with different bytes are read, and their elements are compared by their ID.
- **Read**: The editor writes slides that did not change with the same bytes. If this is not true, slides are compared by
  their content (S1).
- **Rationale**: Notes, a layout, a theme, a new order, and unknown kinds are found in the same way (FR-003). It works in a
  test with no editor.
- **Alternatives considered**: The result of the tool. It has the changes, but not in the same form for all kinds, and it
  does not see an effect on another part of the file.

## R2: Discard one batch and keep another

- **Decision**: Three cases, the first that fits:
  1. No change after the batch: the full copy from before goes back, as in spec 004.
  2. Later changes only on other slides, and the batch changed only slides: the slides of this batch go back one by one.
  3. Later changes on the same slides, or a change of a layout, theme, or master: the panel names what else goes away and
     asks. Then the slides go back, or the full copy for a layout, theme, or master.
- **How a slide goes back**: The slide and the parts that only it uses (notes, pictures, charts, media) come from the copy
  into the present draft. New names prevent a conflict with present parts. The list of slides, the links between the parts,
  and the list of content types are corrected. Then the draft opens under a new ID, as in spec 004.
- **Rationale**: Story 3 asks for this. It is exact, because the parts are copied and not made again.
- **Alternatives considered**: The paste function of the editor (it fits text and backgrounds to the new place, so the slide
  is not the same). The undo list of the editor (ends with a restart, and it is only in order).

## R3: Frames and "go to slide"

- **Read**: The message `genoffice:ai-busy` marks elements on one slide. The editor draws one box around all of them, and
  only when this slide is shown. No message goes to a slide.
- **Decision** (D-O13, owner): One own component next to the present one. It takes a list of slides with
  elements, draws one frame for each element, and goes to a slide.
- **Read**: Elements have IDs that stay after a save (`e_...`). The tool that reads a slide gives them. The host connects
  them with the elements in the file (S2).

## R4: How the host part reaches the PowerPoint editor

- **Finding**: Tool calls for slides run in the main process of the editor and not in its page. The way of spec 004 (an own
  tool name in the page) does not exist here.
- **Decision**: The host needs only reads, saves, and the comparison. The panel sends the frames to the page, because they
  are only needed when the panel is open.
- **Effect**: A review of a presentation works with no change of the editor, apart from the frames.

## R5: Which slide actions of the agent are permitted?

- **Decision**: The same as in version 0.4.0. The plugin needs no list of actions, because the comparison sees the result of
  each one, and the copy from before puts back each one.
- **Alternatives considered**: Refuse actions that are hard to undo (removes functions with no need).

## R6: Links between slides

- A deleted slide that was the target of a link: the editor may change the link on another slide. The comparison then shows
  this other slide as changed, and **Discard** puts both back.
- A slide that goes back keeps its number in the list of slides, so links of other slides find it again.

## Proof points

| ID | Must be true | If it fails |
| --- | --- | --- |
| S1 | A saved file has the same bytes for slides that did not change, and each slide keeps its number | Compare the content of the slides in place of their bytes |
| S2 | The IDs from the reading tool fit the elements in the file, also after a save and a new start | Connect them by kind, place, and text; if that is not clear, frame the full slide |
| S3 | A draft with a slide that was put back opens in the editor and in Microsoft PowerPoint, with picture, chart, video, animation, notes, and links | Use the full copy with a question |
| S4 | A frame follows its element when the user zooms, scrolls, or moves it | Draw the frame again after each change |

## Unknowns

No open question blocks the design. The proof points above decide if the assumptions hold.
