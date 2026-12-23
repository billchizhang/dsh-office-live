# Contract: Test Workflow

File: `.github/workflows/test.yml`. The name "Windows tests" stays.

| Item | Value |
| --- | --- |
| Starts for | A push to `main`, each pull request, and a manual start |
| System | `windows-latest`. No macOS runner (D-O19) |
| Node.js | 22.19.0 (lowest supported version) and 24.x (long-term version) |
| Rights | Read the repository. No secret |
| Time limit | 10 minutes for each job |
| One job fails | The other jobs go on (`fail-fast: false`), so that both versions of Node.js give a result |

Steps in each job, in this order:

1. Check out with the full history.
2. Set up Node.js, and print the system, the processor, and the version.
3. `npm ci --ignore-scripts`
4. `node --check client.js`
5. `npm test`
6. `npm run check:licence`

## The same checks on the Mac

Before each merge, on the Mac of the owner (Apple silicon), for the last commit of the pull request:

1. Clone the repository into a new folder, with its history, and check out the commit.
2. Run steps 3 to 6 with Node.js 22.19.0, and again with 24.x in a second copy.
3. Write the commit, the versions, and the counts into the pull request.

A later spec can add a test, but it does not remove a system or a version without a decision of the owner.
