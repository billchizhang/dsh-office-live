# Contract: Test Runs

No check runs on GitHub, and the repository has no workflow (D-O21). The checks run on two computers of the owner:

| Item | Value |
| --- | --- |
| Systems | Windows x64, and macOS with Apple silicon |
| Node.js | 22.19.0 (lowest supported version) and 24.x (long-term version), on each system |
| When | Before each merge, for the last commit of the pull request |
| Network | Only the clone and `npm ci`. No secret and no model call |

On each computer:

1. Clone the repository into a new folder, with its history, and check out the commit.
2. `npm ci --ignore-scripts`
3. `node --check client.js`
4. `npm test`
5. `npm run check:licence`
6. Do steps 1 to 5 again in a second copy with the other version of Node.js.
7. Write the commit, the versions, and the counts into the pull request.

A later spec can add a test, but it does not remove a system or a version without a decision of the owner.
