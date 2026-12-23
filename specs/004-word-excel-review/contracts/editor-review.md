# Contract: Host Part and Editor

One own tool name, `dsh_review`, through `run_docx_tool` and `run_xlsx_tool`. The input has `action`. Only the host part
sends it. Each answer has `mutated: false`, so that the editor does not take it for an edit of the agent.

## Actions

| Action | Input | Answer |
| --- | --- | --- |
| `hello` | | `{ review: 1 }`. Any other answer means that the editor is too old |
| `begin` | `call` | `{ ready: true }`. The editor notes the state from before |
| `end` | `call` | `{ changes, kinds, single }`. `single: false` means that the call is a batch |
| `cancel` | `call` | Ends `begin` with no result, for example after a failed edit |
| `show` | `changes` | Shows exactly these marks and removes all others. Used after a restart |
| `list` | | The present place and content of each open change |
| `reveal` | `id` | Shows and selects the place |
| `keep` | `ids` | Excel: removes the marks. Word: accepts the changes |
| `discard` | `changes` with their old content | Excel: writes the old cells. Word: rejects the changes |

Rules:

- `keep` and `discard` work on all given changes or on none. If one is not as the host describes it, nothing changes, and
  the answer has the present list.
- An action of the host does not count as an edit of the user.
- In Word, only marks of `DSH (AI)` with a time after the start of the review are ever touched.
- In Excel, the old content has the value with its type, the formula, rich text, and the format as data, with no reference
  that is valid only in one run.

## Messages from the editor to the panel

| Message | When |
| --- | --- |
| `dsh:review-changed` | The user edited a marked place, moved it, or decided with the buttons of Word |
| `dsh:review-focus` with `id` | The user selected a marked place |
| `dsh:review-decide` with `id` and `decision` (`keep` or `discard`) | Excel: the user pressed a button of the box at the cell |

They have no content of the document. The panel checks origin and source as for all messages, and asks the host for the
list.

The panel answers `dsh:review-decide` with `decide` of [host-api.md](host-api.md), with the `seen` of its own list. An ID that is not
in the list, or another `decision`, does nothing. The editor changes no cell and no mark before the host part tells it.

## Message from the panel to the editor

| Message | When |
| --- | --- |
| `dsh:review-texts` with `was`, `empty`, `keep`, `discard` | The editor says `genoffice:ready`, and after a change of the language |

The editor accepts it only from its parent window and the fixed origin, as it does for `genoffice:ai-busy`. The texts are shown as
text, never as markup, and each one has 40 characters at most.

## Box at a cell in Excel (D-O18)

- It shows when exactly one marked cell is selected: "Was 6,500", **Keep**, **Discard**. An empty old cell shows the text `empty`.
  An old content of more than 40 characters is cut with "…"; the list has all of it.
- It is to the right of the cell, and to the left when there is no room. It covers neither the cell nor the next marked cell.
- It goes away with Escape, when the user types in the cell, when another cell is selected, and after the decision.
- After a press, both buttons wait for the answer, so that a second press does nothing.
- A cell that is a part of a batch has no box, because the batch is decided in the list.
- It is not in the workbook, not in a print, and not in the undo list.

## Marks in Excel

A light fill, a line around the cell, and a small triangle in a corner, so that color is not the only sign. The editor draws
them on top, as it does for the range that the agent works on. They are not in the workbook, not in a print, and not in the
undo list.

## Places in the editor source

| File | Place |
| --- | --- |
| `apps/docs/src/renderer/mcp-agent-commands.ts` | Before the check of the tool name |
| `apps/docs/src/renderer/host-bridge.ts` | Next to the present Word part of the plugin |
| `apps/sheets/src/renderer/mcp-agent-commands.ts` | Before the check of the tool name |
| `apps/sheets/src/renderer/op-executor.ts` | Before and after a plan is applied |
| `apps/sheets/src/renderer/App.tsx` | Where the mark for the range of the agent is set up (also for the box), and where a user edit is reported |

The build stops when one of these places is missing or there more than once. Each changed file gets a line that says that
the fork changed it.
