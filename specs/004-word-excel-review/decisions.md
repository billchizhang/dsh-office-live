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

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) is in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
