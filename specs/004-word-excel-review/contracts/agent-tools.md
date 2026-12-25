# Contract: Tools of the Agent

The names and inputs of the tools stay. Only answers and refusals are new. All texts are in English.

## `office_edit` with the review on

```json
{ "applied": true, "saved": false, "review": { "open": 3, "batch": false },
  "next": "The change is in the panel and waits for the user. The original file has not changed. Do not repeat the edit and do not try to save it." }
```

With the review off, or in a PowerPoint file until spec 005, the answer is the same as in version 0.4.0.

## Refusals

| Call | When | Text |
| --- | --- | --- |
| `office_save` | Review open | Only the user can finish the review in the panel |
| `office_edit` with `accept_changes` or `reject_changes` | Review open | As above |
| `office_edit` with `dsh_review`, as a tool or inside an action | Always | Unknown tool |
| Each tool with a file | The file is not open, and its review in this conversation has open changes | Ask the user to open the file in the right sidebar and to decide there |
| `office_edit` | The editor has no review part, and the switch is on | The editor must be built again with `npm run setup` |

A refusal changes nothing: not the draft, the review, or the original. The check is in the host part. The rules for the
agent repeat it only to save a wasted call.

## `office_read`

It reads the draft with the open changes, as the user sees it. In Word, deleted text is marked as deleted, as before.

## Note before a turn

In an open review:

```text
Review open in "budget.xlsx": 2 changes wait for the user. The original file has not changed.
```

When the file is not open, for example after a restart before the user selects its tab:

```text
Review open in "budget.xlsx": 2 changes wait for the user. The file is not open now. The file on the disk does not have these changes. Ask the user to open it in the right sidebar when you need it. Do not look for another way.
```

After decisions, one time:

```text
Decisions of the user in "budget.xlsx": Sheet1!C2 kept; Sheet1!C3 kept; Sheet1!C4 discarded.
```

The note has no text and no value of the document. The save before a turn stays for files with no open review.
