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

## Decisions from other specs that apply here

D-O15 (check on the Windows computer of the owner before the pull request) is in
[spec 002](../002-macos-support/decisions.md). D-O17 (one check by the owner in place of outside testers) is in
[spec 001](../001-credit-and-tests/decisions.md).
