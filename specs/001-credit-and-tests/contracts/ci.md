# Contract: Test Workflow

File: `.github/workflows/test.yml`. New name: "Tests" (now "Windows tests").

| Item | Value |
| --- | --- |
| Starts for | A push to `main`, each pull request, and a manual start |
| Systems | `windows-latest` and `macos-latest`, with a check that macOS is `arm64` |
| Node.js | 22.19.0 (lowest supported version) and 24.x (long-term version) |
| Rights | Read the repository. No secret |
| Time limit | 10 minutes for each job |
| One job fails | The other jobs go on (`fail-fast: false`), so that both platforms give a result |

Steps in each job, in this order:

1. Check out with the full history.
2. Set up Node.js, print the system, the processor, and the version, and check the processor on macOS.
3. `npm ci --ignore-scripts`
4. `node --check client.js`
5. `npm test`
6. `npm run check:licence`

A later spec can add a test, but it does not remove a system or a version without a decision of the owner.
