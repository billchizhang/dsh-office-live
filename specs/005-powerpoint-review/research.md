# Research: Review of Agent Changes in PowerPoint

Read on 2026-12-23 in the pinned GenOffice with its five patches. "Read" is an assumption until its proof point confirms
it. The editor ran only for the proof points: see [the results](#results-of-the-proof-points).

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

- A deleted slide that was the target of a link: the editor leaves the link on the other slide, and it leads to a part that
  is not there any more. The comparison shows this other slide as changed, and **Discard** puts both back.
- A slide that goes back keeps its number in the list of slides, so links of other slides find it again.

## Proof points

| ID | Must be true | If it fails |
| --- | --- | --- |
| S1 | A saved file has the same bytes for slides that did not change, and each slide keeps its number | Compare the content of the slides in place of their bytes |
| S2 | The IDs from the reading tool fit the elements in the file, also after a save and a new start | Connect them by kind, place, and text; if that is not clear, frame the full slide |
| S3 | A draft with a slide that was put back opens in the editor and in Microsoft PowerPoint, with picture, chart, video, animation, notes, and links | Use the full copy with a question |
| S4 | A frame follows its element when the user zooms, scrolls, or moves it | Draw the frame again after each change |

## Results of the proof points

Run on 2026-12-23 on macOS with Apple silicon and Node.js 24.22.3. The real editor ran through `host/runtime.js` with an open
page in a headless Chrome, with **direct tool calls** and no model. The file was the example of `scripts/review-deck.mjs`.
Microsoft PowerPoint and DeepSeek Harness ran on 2026-12-24 (T022, T023). Windows did not run.

### S1: Pass

- Open and save with no change: each part has the same bytes. The ZIP file around them is different.
- 36 kinds of changes, each one in a new copy of the example: only the parts of the change get other bytes, and each slide keeps
  its number. A change of the size or the footer writes all slides, because it changes all slides.
- An exception: if a file has other XML prefixes than the usual ones, the first save writes most parts again (19 parts in a
  test file). The comparison therefore also compares the content (B-005-3), and it found only the one changed slide.
- After a slide is deleted, the link of another slide to it stays in the saved file and leads to a part that is not there. This
  is the present behavior of the editor. Microsoft PowerPoint 16.115.3 for Mac opens such a file
  with no repair message.
- The number of a deleted last slide goes to the next new slide. The comparison then shows a changed slide, not a deleted
  and a new one.

### S2: Pass

- The IDs from the reading tool are the ones that a small script with the rule below found in the file: after the start (17
  elements), after changes, after a save, and after a new start of the editor. `host/deck.js` has the same rule. In the 11
  batches of S3, the reading tool knew each ID that it reported.
- An element has the ID `e_<number>` until the editor changes it. Then it gets an ID of its own, `e_` and 8 digits. The old
  form still works in a tool call. A batch has the ID from after the call.

### S3: Pass

- By hand first: a small script put the deleted slides with the chart and the film back under new names.
- Then with `putBack`, 11 batches: text and link, picture and background, notes, chart data, film, animation, transition,
  two deleted slides, a deleted slide with a new order, two new slides, and first notes with a comment and a table. Slide 7 got
  a later change before each **Discard**.
- Each time, all slides were as before and slide 7 had its later change. The editor opened the file, showed 8 slides, saved
  each part with the same bytes, and went on with new changes.
- With three sections: a deleted slide, a new order, and a new slide went back, and each slide was in its old section.
- Two batches on different slides, each one discarded first, and two batches on the same slide, the last one first: the result
  was the state from before.
- A second file, with one slide on the master and the 11 layouts of a real PowerPoint template: two new slides and two deleted
  slides went back, and the editor opened the file and saved each part with the same bytes.
- All 535 XML parts of 14 results and the example fit the schemas of the format.
- The editor refuses to delete the last slide, so a draft always has one.
- Microsoft PowerPoint 16.115.3 for Mac opened a file with three deleted slides that were put back (chart, film, animation) with no
  repair message. The film, the animation, and the link to the slide with the animation play.

### S4: Pass

Run on 2026-12-23 and 2026-12-24 in a copy of the pinned editor with `scripts/dsh-review-slides.tsx`, first in a headless
Chrome and then with `npm run check:review` in the hidden window of the editor. The place of an element came from the points
of its color on the canvas, and not from the numbers that the frame uses.

| Case | Distance between the right place and the frame |
| --- | --- |
| 50, 82, 100, and 200 percent, and after a scroll at 200 percent | 0 pixels |
| After a move and a new size, also with the new ID, and during and after a drag | 0.2 pixels or less |
| Turned by 30, 90, and 215 degrees | 0.4 pixels or less |
| In a group, and in a group that was moved, made smaller, and turned by 20 degrees | 0.5 pixels or less |
| In a turned group inside a turned and smaller group | Less than 1 pixel, the limit of the check |

- An element that is deleted has no frame, and there is no error. One undo of the user brings the element and its frame back,
  also with new frames and a `goto` between the two.
- `goto` with 2 and 0 shows the slide. With -1, 8 (there are 8 slides), 1,000,000,000, 1.5, "3", "x", `null`, a list, and an
  object, the slide stays. A text that the user edits at this moment is saved first.
- The same two changes with no frame and with three frames gave the same file, byte for byte.
- No frame is on the first page of a PDF export, on a canvas, in the print (`@media print`), or on the screen of the slide show.
- The frames also show in the outline view. The slide sorter, the reading view, and the slide master show none.
- 100 frames are on the screen after 10 to 16 ms. One new drawing of all 100 during a drag takes 0.4 ms.
- The pinned editor keeps no undo step for a change through its tools, and in this setup its **Undo** button can be off when
  there is a step. Both are the same in an editor with no part for PowerPoint. The keys for undo work.
- **Did not run**: Windows, DeepSeek Harness, and the panel, which T009 connects.

### Time to compare

Made-up files, on the same Mac, before the limit went up (B-005-7). The second row ran in a scratch copy with a higher limit.

| File | Slides | Compare | Checksums | Put one slide back |
| --- | --- | --- | --- | --- |
| 30 MB | 68 | 51 ms | 19 ms | 123 ms |
| 50 MB | 68 | 57 ms | 24 ms | 175 ms |
| 10 MB, with 5 MB of XML | 308 | 78 ms | 30 ms | 176 ms |

## Unknowns

- S4 on Windows is open, and Microsoft PowerPoint for Windows.
- A file above the limits of `host/deck.js` (128 MB, B-005-7) cannot be compared. T006 makes one entry for the full file.
