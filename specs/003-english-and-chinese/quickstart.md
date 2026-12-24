# Quickstart: Check English and Chinese

## 1. Tests, on both systems

```sh
npm test
```

Expected: all pass. `test/texts.test.js` proves that no text is missing (SC-001). `test/requests.test.js` has the Chinese
requests of version 0.4.0 with the same result as before (SC-003), and at least 20 requests in each language (SC-004). To see that the test for texts works (SC-006), delete one line of `host/texts/zh.js` in a scratch copy:
the test fails and names the key.

## 2. Build the editor again

`npm run setup`, because the Word part sends keys now. Then `npm run check`.

## 3. In English (SC-002)

1. Set DeepSeek Harness to English in its general settings.
2. Do the first-use tasks of the README: open, edit, save, go back to an older version, and use a template.
3. Change the file with another program while it has an edit in the panel, and solve the conflict.
4. Open a file outside the workspace through a link.
5. Look at the menus of the three editors.

Expected: no Chinese text of the plugin at any place. A document or a file name can be Chinese.

## 4. In Chinese

Do part 3 in Chinese and compare it with version 0.4.0. The meaning of each text is the same.

## 5. Change the language with an open file

Type a sentence, do not save, and change the language. Expected: the panel changes at once, and the sentence is still
there (proof point L1). Set a language that is not English or Chinese: the panel is in English.

## 6. The agent with a real model (SC-005)

Two tasks for each file type, in English and in Chinese. Write down the model, the version of DeepSeek Harness, and the
system.

| File | Task 1 | Task 2 |
| --- | --- | --- |
| Word | Rewrite the second paragraph in a formal tone | Add a sentence about the date after the title |
| Excel | Put the sum of B2:B5 in B6 | Change the price in C3 to 260 |
| PowerPoint | Change the title of slide 2 | Shorten the text box on slide 1 |

Expected: the correct change in 12 of 12 runs, and an answer in the language of the request.

## 7. Documents

Follow `docs/INSTALL.md` and `docs/INSTALL.zh.md` word for word. `git log --follow README.zh.md` shows the commits of the
first author.

## Who does what

The agent does parts 1, 2, 5, and 7, and it can drive parts 3 and 4. Part 6 uses the model account of the owner, so the
agent asks first. Before the pull request opens, it does parts 2, 3, and 5 on the
Windows x64 computer of the owner, through a session that the owner starts there (D-O15, D-O22). The owner does part 3 on
the Mac and reads the new texts in both languages. If no person who reads Chinese checked them, the pull request says so.
