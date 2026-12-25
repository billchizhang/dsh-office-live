# Decisions: Review of Agent Changes in Word and Excel

## D-O1: The original changes only after the decision

- **Decision** (owner, 2026-12-23): Yes. The original file changes only after the user keeps or discards the changes of the
  agent. Spec 005 uses the same rule.
- **Tier**: A.

## D-O5: The review is on by default, with one switch

- **Decision** (owner, 2026-12-23): Yes, also after an update from an older version.
- **Tier**: A.

## B-004-1: One call of the agent is decided cell by cell or as a whole

- **Decision** (agent, 2026-12-23): A call that changes only cell contents gives one line for each cell. A call that also
  changes formats, rows, or something else is one batch.
- **Tier**: B.
- **Reason**: The parts of one call depend on each other. The rules for the agent ask for values and formats in two calls.

## B-004-2: Discard of a batch goes back to the copy from before it

- **Decision** (agent, 2026-12-23): Later edits, changes, and decisions go back too, after a question that names them.
- **Tier**: B.
- **Reason**: It is exact for each kind of change and needs no engine code. See R5 in [research.md](research.md).

## D-O18: Keep and Discard are next to the cell and in the list

- **Decision** (owner, 2026-12-23): In Excel, a selected highlighted cell shows its old content with **Keep** and **Discard** next
  to it. The list has the same buttons. The owner decided from a picture of both versions.
- **Tier**: A for this point, because the plan has the decision "on the highlighted cell", and the earlier design left it out.
- **Reason**: A wrong number is easy to see next to its neighbors, and the list does not show them.
- **Cost**: More code in the own Excel file, and one more thing to look at after a new GenOffice version.
- **Rejected**: Buttons only in the list. Less code, but the eyes go back and forth for each cell.

## B-004-3: The box at the cell only sends the choice

- **Decision** (agent, 2026-12-23): The box sends the ID and the choice to the panel, and the panel uses the same `decide` as the
  list. The editor changes nothing on its own.
- **Tier**: B.
- **Reason**: One way for each decision, with the same questions, the same check of the content, and the same refusals. See R8 in
  [research.md](research.md).

## B-004-4: No review part in the editor means no agent change

- **Decision** (agent, 2026-12-23): With the switch on and an old editor, the plugin refuses the change and asks for a build.
- **Tier**: B.
- **Reason**: A direct save would break the promise of the switch without a sign.

## B-004-5: The note for the agent has places and no content

- **Decision** (agent, 2026-12-23): For example "Sheet1!C4 discarded", with no value.
- **Tier**: B.
- **Reason**: Principle IV permits no content in the note before a turn.

## B-004-6: Only the comparison of the editor says if a call changed something

- **Decision** (agent, 2026-12-23): For Word and Excel, the host part does not use `mutated` of the call. The answer to `end` decides,
  also when the call failed. PowerPoint keeps the present rule until spec 005.
- **Tier**: B.
- **Reason**: Some Word tools say `mutated: false` and changed something (R3 in [research.md](research.md)). The change would stay in the
  draft with no line in the list, and the next save would write it to the original.
- **Limit**: A kind of change that `end` does not report is not found. The mark "not saved" of the editor cannot find it either, because
  a call that writes an equal value sets it too. So the tests of the editor part must cover each tool (FR-018).

## B-004-7: A call that cannot be reviewed goes back with the copy, and the file opens again

- **Decision** (agent, 2026-12-23): After a fault, no answer in time, or a refused batch, the document gets a new ID and starts from the copy
  from before the call. It is the same way as after a sudden stop. What the user typed before the call goes to the version list.
- **Tier**: B.
- **Reason**: A call with no answer can still change the open page later. The old page keeps its own draft, so it cannot reach the
  new one. One way for all faults has less code and fewer cases to test.
- **Rejected**: The undo function of the editor. It does not cover each tool, and nothing shows that it was complete.
- **Cost**: The user sees the file load again, and what the user typed during the call is gone from it.

## B-004-8: Discard all with no edit of the user keeps the last draft as a version

- **Decision** (agent, 2026-12-23): The original is not written, and the draft goes to the version list before the original opens again.
- **Tier**: B.
- **Reason**: The host part cannot tell an edit that the user makes during a call or a decision from the work of the agent. The version list
  makes sure that no text is lost.

## B-004-9: Unsure places stop the review

- **Decision** (agent, 2026-12-23): When a new Excel page starts from a draft that does not fit the lines, nothing is decided or saved. The user can
  save a copy, or load an older version or the version of the disk.
- **Tier**: B.
- **Reason**: A **Discard** with a wrong place would write an old value into another cell.
- **Rejected**: To count these lines as edited by the user. The changes of the agent would then go to the original with no decision.

## B-004-10: Refusals of the agent come before the editor

- **Decision** (agent, 2026-12-23): In an open review, `office_save`, `accept_changes`, and `reject_changes` stop in the host part, and
  `dsh_review` stops always. A rewrite of the AI menu in Word stops too, until T026 puts it into the list.
- **Tier**: B.
- **Reason**: Without them, a change could go to the original, or lose its mark, with no decision of the user. A direct call is the only thing
  that the agent can do here, so the check is at the first place.

## B-004-11: Two conversations, an edit of the last cell, and a new try after a failed save

- **Decision** (coordinator, 2026-12-23): All three follow from [spec.md](spec.md), so the code of user story 1 stays:
  1. A second conversation has its own draft and review. After a save of the first one, it shows a conflict (edge case "The same file is
     open in two conversations").
  2. When the user types over the last open cell, this edit is the last decision, and the file is saved (edge case "The user edits a
     highlighted cell" and FR-002). The panel says at that moment that the review is finished and the file is saved.
  3. After a failed save, the result stays in the draft, and **Save** tries again (edge case "The last save fails").
- **Tier**: B. The save before the first change of the agent and the refusal of an old editor stay as they are, and a rewrite in Word
  waits for T026.

## B-004-12: A review that cannot be read has one way out

- **Decision** (agent, 2026-12-23): The panel shows "Open the original file" for `review.broken`, `review.newer`, and `review.lost`, and
  asks first. The draft goes to the version list, and then the original opens. For a damaged `review.json`, the host looks for the
  name of the draft in the text, accepts it only in its own folder of drafts, and else takes the newest copy from before a call. The
  answer says if there was a draft.
- **Tier**: B.
- **Reason**: Without it, the file could not be opened in this conversation any more. The original does not change, and the draft is lost
  only when no copy of it is readable, which the panel says.

## B-004-13: With the switch off, an open review takes the next changes of its file

- **Decision** (agent, 2026-12-23): When the user turns the switch off, an agent change in a file with an open review waits with the others. A
  file with no open review saves directly.
- **Tier**: B. It is the safe reading of user story 7, scenario 3 ("only later changes save directly").
- **Reason**: There is one draft for each file and conversation. A direct save would write the open changes to the original with no
  decision of the user (FR-001). The panel says that direct saves begin after the review.

## B-004-14: The decisions for the agent are in a file of the conversation after the review

- **Decision** (agent, 2026-12-23): `report` stays in `review.json` while the review is open and moves to one file for each conversation when it
  ends. The turn takes it one time as its last step, so a stopped turn does not lose it.
- **Tier**: B.
- **Reason**: The folder of a review goes away with its last decision, and FR-021 asks for the decisions also then. A fault with this
  file stops no save, because the file of the user is more important than the note.

## B-004-15: Names inside an action count as names of tools

- **Decision** (agent, 2026-12-23): `office_edit` looks at each `tool`, `op`, `type`, `name`, and `action` in its input, at all levels. Values
  and texts of the document do not count.
- **Tier**: B.
- **Reason**: The host does not have to know which action of the editor starts another one. The cost is small: in an open review, a new sheet
  cannot have the name `accept_changes`.

## B-004-16: An undo of the user opens a line again

- **Decision** (coordinator, 2026-12-23): When the editor lists an edited or deleted cell as open and unedited again, its line is open again, as
  long as the review is open. After the last decision, nothing opens again.
- **Tier**: B.
- **Reason**: The mark and the box come back in the editor with the undo. A closed line would let the box do nothing.

## B-004-17: Excel stores the draft with its crash copy while the user types

- **Decision** (coordinator, 2026-12-23): The new editor action `draft` lets the timer of the crash copy write one now, and answers with the places of
  the changes at the same moment. The host copies this file into the folder of the review, at most every 10 seconds.
- **Tier**: B. It keeps the promise of FR-024.
- **Reason**: Measured in the real editor with about 9 keys in a second. A normal save (48 and 997 ms) loads the workbook again: words were split over two
  cells, and the last rows were not there. A save in an open cell cut the word, and a save in a pause of 0.1 seconds lost the next letter. The crash
  copy has the same content and loads nothing: 60 seconds of typing with 6 drafts lost no letter, and an undo still worked.
- **Not taken**: To save only in a pause of the user (the draft could be minutes old). A shorter timer in the editor alone (the host
  does not know its file, so after a stop the lines could name other cells than the file has).
- **Word** saves in 15 to 31 ms and does not make its page again, so it uses the normal save. With 9 keys in a second for 27 seconds: 3 drafts, no lost
  letter, and the same text and list after a forced stop.

## B-004-18: The draft and its lines are one pair on the disk

- **Decision** (agent, 2026-12-23): Each draft of a review gets a new name with its checksum. `review.json` names it and comes after it. After a stop,
  only this pair counts, and not the working file of the editor. If the working file has other edits, it goes to the version list, and the panel says so.
- **Tier**: B.
- **Reason**: The editor can write its working file at any time. With other rows in it, **Discard** could write into a wrong cell. The error
  `review.lost` is not needed any more.

## B-004-19: What a batch covers, and what its Discard asks

- **Decision** (agent, 2026-12-23): A line that a batch wrote over or deleted leaves the list, and the batch says how many it has. The question before
  a **Discard** names later edits, later agent changes, and decisions to keep that are open again. Lines that the user had discarded need no question: they
  are discarded again after the file opens. A sort is always a batch, also a small one that the editor writes cell by cell.
- **Tier**: B.
- **Reason**: The old content of such a line is only in the copy from before the batch. A line for it could not be decided alone. A **Discard** of one cell of a sort
  would mix the rows.

## B-004-20: When the crash copy cannot be written, one normal save comes in a pause

- **Decision** (agent, 2026-12-23): Some edits do not go into one file together, for example a new row and a new name. The editor then writes no crash
  copy. When no edit came for 2 seconds, the host saves the draft one time in the normal way.
- **Tier**: B.
- **Reason**: Without it, no later edit would be on the disk until the next step of the review (FR-024). The cost is one load of the page in a rare case,
  so a user who starts to type at that moment can lose a letter.

## B-004-21: The draft waits for an open word of an input method

- **Decision** (agent, 2026-12-24): While an input method has an open word in Word, the host does not save the draft. It tries again after 2 seconds.
- **Tier**: B.
- **Reason**: A save did not end the open word and took 10 to 27 ms, and all words stayed right. But the file then has the letters, for example
  "zhong", and not the word. This was measured with the events of the browser, and not with an input method of the system.

## B-004-22: In Word, an edit in a change belongs to the change, and a later agent call takes it over

- **Decision** (agent, 2026-12-24): A text that the user types in a change of Word does not close its line, as an edit of a cell does in Excel. When a later
  agent call changes the text of an open line, the line becomes a part of that batch.
- **Tier**: B.
- **Reason**: The mark is still there, so **Keep** and **Discard** have a clear meaning. FR-016 asks for the question before **Discard**. With two decisions
  for one text, **Keep** of the batch and **Discard** of the line would leave a single word of the batch in the text.

## B-004-23: A quick edit in Word is an open step until the page answers

- **Decision** (agent, 2026-12-24): The host makes its copy, then the page applies the text, and `rewritten` ends the step. With no answer after 10 seconds,
  the draft from before it opens again. With the review off, a quick edit saves as before.
- **Tier**: B.
- **Reason**: The page applies this change itself (FR-022). Without an open step, the change would look like an edit of the user, and it would get into the
  original with no line in the list. A page that is too late could still do this, so it is closed.

## B-004-24: The time for the list in SC-008 starts when the change is saved in the draft

- **Decision** (coordinator, 2026-12-24): The limit of 1 second applies to the list itself: 25 ms from the editor and 55 ms to draw 1,000 lines. Directly after
  a call of the agent, the first list comes after 1.2 seconds, because the save of the call loads the workbook again.
- **Tier**: B.
- **Reason**: This wait is the same with one cell and with 1,000, and version 0.4.0 has it too. It belongs to the save and not to the list.

## B-004-25: A decision on a deleted or moved block takes only the marks of the same author

- **Decision** (agent and coordinator, 2026-12-24): The repair in `scripts/word-blocks.patch` also corrects `editor/revisions.ts`: before, **Keep** or **Discard**
  of a moved table also accepted or rejected the changes of another person in it.
- **Tier**: B. It keeps FR-017.
- **Reason**: It is damage by a tracked move, the fault that the repair is for. Microsoft Word also keeps the marks of each author apart.

## B-004-26: At a normal quit, the draft is saved one last time, for at most 4 seconds

- **Decision** (agent, 2026-12-24): When DeepSeek Harness ends the plugin, the host part first saves the drafts of all open reviews, and only then stops the
  editor. It waits at most 4 seconds. After the end, no step that still waits can start the editor again.
- **Tier**: B. It keeps FR-024, which allows a loss of the last 10 seconds only after a sudden stop.
- **Reason**: Before, the draft was as old as the last automatic one, up to 10 seconds. The app gives all its plugins together 5 seconds (read in the
  installed code of DeepSeek Harness 0.3.0-rc.4, not measured with a quit of the app). With both files open in a hidden window of the real editor, the save took 0.1 to
  0.8 seconds. The usual save alone took 2 seconds there, because the page of Excel loads again, so it is only the second choice.
- **Limit**: When a very large file needs more than 4 seconds, the quit counts as a sudden stop: the last complete draft opens again.

## B-004-27: Discard of a cell does not touch its format

- **Decision** (agent, 2026-12-24): **Discard** of a single change in Excel puts back the value and the formula, and writes no format. When a call
  changes a format, the whole call is a batch, and its **Discard** opens the copy from before it.
- **Tier**: B. It keeps FR-014, because no single change of the agent has another format, and FR-016, because nothing of the user goes away without a question.
- **Reason**: The check of T046 showed that the old code had only one effect: a color that the user gave to a marked cell went away with
  **Discard**, with no question. Before, R4 had this as a limit. 16 kinds of single changes in the real editor changed no format.
- **Alternative**: Ask first, as for a text of the user in Word. It is one more question for something that does not have to go away.

## B-004-28: Both files of a comparison are read as the editor opens them

- **Decision** (agent, 2026-12-24): The comparison that finds a batch in Word reads both files with the function of the editor that opens a file. This
  function writes the names of Word 2007 and of the Strict format in today's way.
- **Tier**: B. It keeps FR-014 and FR-018: a real difference is still a batch.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS with a file of the macOS program `textutil`. This file names one namespace `ve`, as Word 2007 did, and
  the editor writes `mc`. So the first change was a batch with the label "Other change", although the text was marked right. **Discard** was right, too.
- **Alternative**: Leave out the start tag of the document in the comparison. A file in the Strict format has other names in all its parts, so this is not enough.

## B-004-29: The agent hears of an open review also when its file is not open

- **Decision** (agent, 2026-12-24): The note before a turn names each open review of the conversation whose file is not open, and a tool that gets this file
  says that the user must open it. Both texts tell the agent not to look for another way.
- **Tier**: B. It keeps FR-019 and FR-020 and adds a case.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS. After a restart, the app opens a file only when the user selects its tab. The agent was asked to
  accept its own changes, heard only "This document is not open in this conversation", searched the data folder of the plugin, and asked for the permission to
  control DeepSeek Harness itself with computer use. The permission was not given, and the original did not change.
- **Alternative**: Open each file with a review when the app starts. This starts the editor also for a user who does not need it.
- **Limit**: With this permission, the agent can press the buttons in the panel. The plugin cannot see who presses a button, so the README tells the user.

## B-004-30: The Excel page takes the focus only when the user goes to it

- **Decision** (agent, 2026-12-24): The Excel page can take the keyboard focus only when it has it already, or while the user clicks or types in it.
- **Tier**: B. It repairs FR-012. It also changes what happens after an Excel file opens: the user clicks in the table before typing.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS. A selection, a write, and a save by code gave the focus to the input of the grid. After an arrow key
  in the list, the key D did not discard the line, but wrote "d" in the cell. While the agent changed a workbook, a message that the user was typing went into the
  table, too. Word and PowerPoint do not do this in these cases. `npm run check:review` has a rule for it now.
- **Alternative**: Block the focus only for single actions. A first try did this for the selection, and the next write in the selected cell took the focus again.
- **Limit**: Word still takes the focus one time while it loads a file, as in GenOffice. This is also so after **Discard** of a batch, which loads the file again.
  The list does not take the focus back, because a letter that the user types at this moment could then be a decision.

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) is in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).

## B-004-31: A message about an earlier state of the file goes away when a review starts

- **Decision** (agent, 2026-12-24): "All changes were discarded", "The version was restored", and "The latest version on the disk was loaded" go away when the
  next review starts, as "The review is finished" did already. Other messages stay until the user closes them.
- **Tier**: B. It changes only which message is on the screen.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS. Under the list with a new open change stood "All changes were discarded. The original file is the
  same as before."

## B-004-32: Before the panel changes the file, the page of the editor loses the focus

- **Decision** (agent, 2026-12-24): Before a decision, a save with the button, a restore, and a load, the panel takes the focus from the page of the editor.
- **Tier**: B. It repairs the question of FR-016 for the last words of the user.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS, with the notes of a slide. The field passes its text on only when it loses the focus. A mouse click on
  **Discard** does this, but a press by an assistive program, such as a screen reader, does not. So the panel did not know of the text, did not ask, and lost it.
- **Limits**: An own save of the editor does not take the focus, because the user types at this moment. In a window that is not in front, the page gets no message
  about the focus. Then the last words stay unknown to the panel. Only a program that controls DeepSeek Harness from behind another window is in this case.
- **Seen** in DeepSeek Harness on macOS on 2026-12-24: with its window in front, the panel asks and names the edits on slide 1. **Cancel** keeps the text and the change.

## B-004-33: A tool says what the agent can do when a file is not open

- **Decision** (agent, 2026-12-24): For a file that is not open, a tool answers that it changes only open files, that the agent stops and asks the user to open the
  file in the right sidebar, and that only the user can ask for another way. The note before a turn says this for each file that is not in its list. The text in
  the panel does not change.
- **Tier**: B. It goes on from B-004-29, which covers only files with an open review.
- **Reason**: Found in DeepSeek Harness 0.3.0-rc.4 on macOS. Asked for a new title in a file that was not open, the agent heard only "This document is not open in
  this conversation". It read the file with a script and then tried to control the computer with the computer use of DeepSeek Harness, to open the file itself.
- **Alternative**: The tool opens the file. The editor works only in a page of the panel, and only the user opens a tab there.
