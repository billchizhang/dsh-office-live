# Quickstart: Check the Review in Word and Excel

Use made-up documents: a workbook with values, a date, a currency, rich text, and formulas, and a Word file that has a
tracked change of another person.

## 1. Tests with no editor, on both systems

```sh
npm test
```

Each path below has a test for Word and one for Excel that compares the bytes of the original before and after (SC-001):

| Path in an open review | Expected |
| --- | --- |
| Save button and shortcut | Held, same bytes |
| Automatic save of the editor | Held, same bytes |
| Save before a turn of the agent | Skipped, same bytes |
| `office_save` | Refused, same bytes |
| "Keep my version" after a conflict | Refused, same bytes |
| Close of the panel, normal quit, sudden stop | Same bytes, and the review is there again |
| Discard all with no edit of the user | Nothing is written (SC-003) |

Other groups: each refusal (SC-006), each edge case of the spec, a stop at each step of a change, and the switch. A table at
the top of `test/review.test.js` names the test for Word and for Excel for each rule of FR-001 to FR-027 (SC-002).

## 2. Build and check with the real editor

```sh
npm run setup
npm run check
npm run check:review
```

`check:review` opens made-up files, plays the agent with direct tool calls, decides, and compares cells, text, and format. It takes about 2 minutes.
It also measures 1,000 cells (SC-008): the list opens and goes to another line in 1 second or less, and **Keep all** ends in
10 seconds or less.

## 3. By hand in DeepSeek Harness with a real model

1. Excel: "Set C2:C4 to these three values", with a formula in one cell. Keep two in the list, and discard one with the
   box next to its cell. The formula is back. Scroll and zoom: the box stays next to its cell.
2. Word: "Rewrite the first and the third paragraph". Keep one, discard one. The mark of the other person is still there.
3. "Sort the table by date" and "Insert two rows at the top". Discard each one.
4. "Set the margins to 2 cm" in Word. The list has a batch with a note that Word shows no mark.
5. Type something after a batch, then discard the batch. The panel names your edit first.
6. Keep one of three changes, stop the app by force, start it again, and open the file. Two changes are open (SC-005).
7. Ask the agent to save and to accept its own changes. Both are refused.
8. Decide, then ask the agent what the user kept.
9. Turn the switch off, ask for a change, and see the direct save. Turn it on again.
10. Do steps 1 and 2 only with the keyboard.

## 4. Microsoft Office (SC-004)

Open each file after **Keep all**. No repair message, no highlight, and no open mark of `DSH (AI)`.

## 5. One wrong value (SC-007)

The agent prepares a workbook with 20 changed cells, one of them wrong, and does not say which one. The owner finds and
discards it in less than 2 minutes.

## Who does what

The agent does parts 1 and 2 on the Mac. Before the pull request opens, it does part 1, part 2, and the first two steps
of part 3 on the Windows x64 computer of the owner, through a session that the owner starts there (D-O15, D-O21, D-O22). The agent can drive part 3 on the Mac, but it
uses the model account of the owner, so it asks first. The owner does part 5.
Say for each result if it came from a real model, a stand-in, or a direct tool call.
