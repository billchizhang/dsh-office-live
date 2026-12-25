# Decisions: Review of Agent Changes in PowerPoint

## D-O13: A small change of the PowerPoint editor for the frames

- **Decision** (owner, 2026-12-23): One small own file goes into the PowerPoint editor, connected at 3 places. Each changed
  element gets its frame, and a slide number in the list goes to the slide.
- **Reason**: The plan says that the editor can show a frame around an element. It can, but only one box on one slide, and
  it cannot go to a slide when the user selects it in the list. The plan names no change of the engine for PowerPoint.
- **Tier**: A (an engine change that the plan does not name).
- **Rejected**: No engine change. The present box would show all changes of the selected slide, and the user would go to the
  slide on their own. That does not meet FR-002 and scenario 4 of story 1.
- **Limit**: The decision covers the frames and "go to slide" as in [contracts/slide-frames.md](contracts/slide-frames.md).
  A larger change of the editor goes to the owner again.

## B-005-1: The host finds the changes by comparing two files

- **Decision** (agent, 2026-12-23): Before and after each call, not from the answer of the tool.
- **Tier**: B.
- **Reason**: It also finds changes that nobody thought of. See R1 in [research.md](research.md).

## B-005-2: Single slides go back by copying their parts

- **Decision** (agent, 2026-12-23): If later changes are only on other slides, the host copies the old slides into the
  draft. Otherwise it uses the full copy, after a question.
- **Tier**: B.
- **Reason**: Story 3 needs it, and the paste function of the editor does not give the same slide.

## B-005-3: The same content in other bytes is no change

- **Decision** (agent, 2026-12-23): The host compares the bytes first. If they are different, it compares the content of the
  XML, with no regard to prefixes, comments, and the order of attributes.
- **Tier**: B.
- **Reason**: Proof point S1 holds for usual files. But if a file has other XML prefixes, the editor writes most parts again at
  the first save, and each slide would be a change. See S1 in [research.md](research.md).

## B-005-4: Three additions of the editor are not in the entry

- **Decision** (agent, 2026-12-23): The first master of the notes, a new table style, and a new author of comments are not
  reported. A change of one that was there before is.
- **Tier**: B.
- **Reason**: The editor adds them with the first notes, a table, or a comment. No old slide looks different. If they were
  `shared` or `other`, **Discard** of new notes would need the full copy and take later batches with it.
- **Limit**: After **Discard**, these additions stay in the file. They have no effect on a slide.

## B-005-5: Slides go back only if each slide is exactly as in its source

- **Decision** (agent, 2026-12-23): `putBack` opens its own result and compares each slide with the copy or with the draft. If
  one is different, it fails, and the panel offers the full copy.
- **Tier**: B.
- **Reason**: A later change can take away what an old slide needs, for example the target of its link. The user must not get a
  slide that is almost right.

## B-005-6: Sections follow the slides

- **Decision** (agent, 2026-12-23): A slide that only goes to another section is a new order. New, deleted, and renamed sections
  are `other`. When the list of slides changes, `putBack` writes each slide into one section.
- **Tier**: B.
- **Reason**: The design did not name sections. The editor leaves deleted slides in the list of a section and does not add new
  ones, so the list must be corrected when slides go back.

## B-005-7: Presentations up to 128 MB

- **Decision** (coordinator, 2026-12-23): `host/deck.js` has limits of its own: 128 MB for a file, 256 MB for all unpacked
  parts, 48 MB for one XML part, and 4,500 parts. The review also works above them: the batch is then one entry for the full
  file with no slides and no frames, and **Discard** puts the full copy back.
- **Tier**: B.
- **Reason**: The limit of 32 MB for templates is too small for a presentation with a film. The time is no reason for a limit
  (57 ms for 50 MB). The memory is: two files are open at the same time.

## B-005-8: A frame stays with its slide and its element until the next list

- **Decision** (agent, 2026-12-23): When a list arrives, the editor connects each entry to the slide that has this number at
  this moment, and each element to the one of the open page. It does not look at the number or the old ID again.
- **Tier**: B.
- **Reason**: The host counts again only after a save. Before that, the user can move a slide, and the first change of an
  element gives it a new ID. A frame around the wrong slide is worse than none, and a frame must not go away with the first
  move of its element.

## B-005-9: An editor with no frames for PowerPoint is an older build

- **Decision** (agent, 2026-12-23): `checkEngineFiles` also looks for the part for PowerPoint, as it does for Word and Excel.
- **Tier**: B.
- **Reason**: Without it, the review would show entries with no frames and would not say why. Each present editor must be built
  again with `npm run setup`.

## B-005-10: The draft of a presentation is a normal save

- **Decision** (agent, 2026-12-24): In an open review, the host saves the draft with the save of the editor, about every 10 seconds while
  the editor says that there is something to save. It also saves when the editor says that there is nothing, but then it waits 400
  times as long as the last save took: 10 seconds for a small file, and about 5 minutes for one of 50 MB.
- **Tier**: B.
- **Reason**: Measured with the real editor on macOS: 5 saves in 30 seconds of typing lost no letter and did not load the page again, and
  each one took 19 to 27 ms (0.7 to 1 second for 50 MB). So the way of Excel with a second file is not needed. After an undo of a
  saved edit, the editor says that nothing is to save, although the file on the disk still has the edit.
- **Limit**: The editor puts the text of an open text box and of the notes into its document when the user leaves them. Before that, it is
  not in the draft, and the editor says that nothing is to save. So a stop or a quit loses it. A click in the panel closes the box
  first, and the text is then an edit like each other one.
- **For the last save at a quit** (spec 004): `keep` answers `true` when it saved, and `false` when it only waits for the next time.
  `refresh` always saves. Neither of them gets the text of an open box, and `keep` answers `true` then.

## B-005-11: An edit of the user is a difference in the parts of the file

- **Decision** (agent, 2026-12-24): Before each step, the host saves the draft and compares the names, sizes, and check values of its
  parts with the ones from after the last step. Only a difference is an edit of the user. The word of the editor (`dirty`) does not count.
- **Tier**: B.
- **Reason**: The editor packs the file again with each save, so the bytes are different with no edit. After an undo, `dirty` is wrong.
- **Limit**: The undo of the editor can also take back a change of the agent. The batch then stays in the list, and both decisions are right.

## B-005-12: The question names slides, and nothing goes away that it does not name

- **Decision** (agent, 2026-12-24): Before a **Discard** that takes more with it, the panel names each later batch with its slides, the
  slides that the user edited after it, and a newer order or other sections of the user. Only when the full copy must go back, it says "All that you
  edited after it". The consent counts only for this list. If the user edits in the last moment, nothing goes back, and the panel says
  that the list has changed.
- **Tier**: B, from FR-006.
- **Effect**: Each **Discard** puts the present state into the version list first, also with no question. The list has 20 places.

## B-005-13: The host writes the result of the last Discard itself

- **Decision** (agent, 2026-12-24): When a **Discard** is the last decision and another batch stays, the host writes the new draft into the
  original with the same rules as each save (version first, conflict when the disk has something else). It does not ask the page.
- **Tier**: B. When the original changes stays as in spec 004: after the last decision.
- **Reason**: The open page still has the content from before the **Discard**, and its save would bring it back.

## B-005-14: A result with the same parts as the original is not written

- **Decision** (agent, 2026-12-24): When the review ends and all parts of the draft are the ones of the original, the original keeps its
  bytes and its time, and there is no new version.
- **Tier**: B, as the same bytes in Word and Excel (FR-002 of spec 004).

## B-005-15: The agent hears that one call is one decision

- **Decision** (agent, 2026-12-24): The note for the agent says that the user decides on each call in PowerPoint as one change, and that
  changes that do not belong together go into calls of their own.
- **Tier**: B.
- **Reason**: Without it, an agent puts all slides into one call, and the user can only take or leave everything.

## B-005-16: Four or more slides in a row are one range

- **Decision** (agent, 2026-12-24): The list and the question write "Slides 1–300" and not 300 numbers. A click goes to the first slide of
  the range. Of more than 8 deleted elements, 8 have their name and the others a count.
- **Tier**: B.
- **Reason**: A new theme or size changes all slides. A question with 300 numbers does not fit on a screen.

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) is in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
