# Quickstart: Check the Review in PowerPoint

Make an example presentation with made-up content: 8 slides with a picture, a chart, a video, an animation, speaker notes,
and a link from slide 1 to slide 6.

## 1. Tests with no editor, on both systems

```sh
npm test
```

- All rules of spec 004 for the original file, the refusals, the restart, and the switch pass for `.pptx` (SC-001, SC-002).
- Compare: changed text, new and deleted element, new and deleted slide, new order, notes, layout, theme, and an unknown
  part.
- Put back: each kind of slide above. All other slides have the same bytes (FR-007).

## 2. With the real editor

```sh
npm run setup
npm run check:review
```

The check changes the example file with direct tool calls, discards each batch, saves, and compares each slide with the one
from before (SC-003).

## 3. By hand with a real model

1. "Change the titles of slides 2 and 5, and move the picture on slide 2." Each changed element has a frame. Select slide 5
   in the list: the editor goes there.
2. Ask for a second change on slide 5 and a third on slide 7. Discard the third: the others stay.
3. Discard the first: the panel names the second one and asks. Select **Cancel**: nothing changes. Then confirm.
4. "Delete slide 6 and put slide 8 first." Discard: slide 6 is back in its place, and the link of slide 1 works.
5. "Change the speaker notes of slide 3." The entry says "notes".
6. Type on a slide with a frame, then discard its batch. The panel names the slide first.
7. Stop the app by force in an open review and start it again. The review and its frames are there.
8. Turn the switch off and see the direct save.

## 4. Microsoft PowerPoint (SC-004)

Open the file after **Keep all**, and after **Discard** of single slides. No repair message and no frame. Play the video, the
animation, and the link.

## 5. No more explanation (SC-005)

The owner, who knows the review from Excel, keeps one batch and discards one with no more explanation.

## Who does what

The agent does parts 1 and 2 on the Mac. The agent can drive part 3 after the owner permits
the use of the model account. It can open the files of part 4 on the Mac. Before the pull request opens, it
does part 1, part 2, step 1 of part 3, and part 4 on the Windows x64 computer of the owner, through a session that the owner
starts there (D-O15, D-O21, D-O22). The owner does part 5.
