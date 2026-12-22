# Tasks

## 1. Branch and dependency alias setup

- [x] 1.1 Fetch `origin` and create a fresh branch in a new worktree from current `origin/main` (not from the stale local `main`, not from Dependabot PR #566); verify `git merge-base --is-ancestor b705e94272fab517235f6cf17ae1ac19d32ecd2d HEAD` succeeds (#564's merge commit) and `git rev-parse HEAD` equals `git rev-parse origin/main` at branch creation.
- [x] 1.2 In `package.json` `devDependencies`, replace `"typescript": "6.0.3"` with `"typescript": "npm:@typescript/typescript6@^6.0.2"` and add `"@typescript/native": "npm:typescript@^7.1.2"`; verify `node -e "JSON.parse(require('fs').readFileSync('package.json'))"` exits 0 and `git diff package.json` contains only those two dependency lines.
- [x] 1.3 Run `npm install` to regenerate `package-lock.json`; verify the lockfile diff resolves `node_modules/@typescript/native` to TypeScript 7.1.2 and `node_modules/typescript` to `@typescript/typescript6` 6.0.2 (with its `@typescript/old` TypeScript 6 dependency), and that no unrelated dependencies changed (review `git diff --stat package-lock.json` and the alias entries).
- [x] 1.4 Delete `node_modules`, run `npm ci`, and verify it exits 0; run `npm ls typescript @typescript/typescript6 @typescript/native` and verify no `invalid` or peer-dependency errors; run `node -e "const ts=require('typescript'); console.log(ts.version, ts.versionMajorMinor)"` and verify the tooling API reports TypeScript 6.x (record the installed `@typescript/old` version).

## 2. Compiler resolution verification

- [x] 2.1 Verify `npx tsc --version` prints `Version 7.1.2` and `npx tsc6 --version` prints a 6.x version; if `npx tsc` does not resolve to TypeScript 7, stop before proceeding and record the bin-resolution output.
- [x] 2.2 Verify the TypeScript 7 typecheck gate passes with `npx tsc --noEmit` exiting 0 (and `npm run check` running `tsc && wrangler deploy --dry-run` exiting 0); verify no changes were needed to `tsconfig.json`, `tsconfig.jest.json`, or `client/tsconfig.json` (no tsconfig/ESLint/Jest/workflow config files changed; the functional diff is only `package.json` and `package-lock.json`, and the OpenSpec change artifacts are also in the commit).

## 3. Local CI-equivalent validation

- [x] 3.1 Run `npm run lint` and verify it exits 0 with no `typescript-eslint does not support TS 7.0.` error (this gate failed on PR #566).
- [x] 3.2 Run backend Jest with `npm run test:coverage` and verify all suites load and pass with coverage thresholds met (previously 80/80 suites failed to load on PR #566); run `npm run test:legacy:coverage` and verify it passes.
- [x] 3.3 Run client Vitest with `npm run test:client:coverage` and verify it passes.
- [x] 3.4 Run the remaining lint-workflow steps (`npx wrangler types --check --strict-vars=false`, `npm run check:validators`, `npm run check:assets`, `npm run build:client`, `npm run check:assets:versions`, `npm run check:assets:refs`, `npm run check:service-worker`, `npm run check:image-manifest`) and verify each exits 0; verify `git status --short` shows no changes to generated files (`worker-configuration.d.ts`, `src/generated/asset-versions.ts`, `public/sw.js`).

## 4. Publish, verify CI, and supersede #566

- [x] 4.1 Commit the `package.json` and `package-lock.json` changes, push the branch normally (no force), and open a PR against `main` whose body states it supersedes #566 and lists the local verification results; verify with `gh pr view` that the PR is open and its head SHA matches the pushed commit.
- [x] 4.2 Wait for all PR checks at the exact head SHA to complete; verify ESLint, Backend Tests, Client Tests, E2E Tests, Legacy UI Tests, and Workers Builds are all green and the PR is mergeable with no conflicts. Do not merge while any check, including Workers Builds, is failing or pending. (All checks green at pinned head `29e25bd39aaad74b9850ce012e74f9ea71e6becc`.)
- [x] 4.3 Merge the PR using the repository's normal merge method at the verified green head; close #566 as superseded; verify via `gh pr view` that the new PR is `MERGED` and #566 is `CLOSED`, and confirm `main`'s `package.json` contains both alias entries. (PR #567 merged at `0e48e9d1dddcd392815905b1863934126e2bc4b7`; #566 CLOSED; main package.json aliases confirmed.)

## Workflow follow-up

- Run an independent review pass on the implementation diff before merging the PR.
- Archive this change after the PR is merged and verified on `main`.
- On the next Dependabot run, check whether Dependabot still opens update PRs for the alias dependencies (`@typescript/typescript6` and `@typescript/native`) and record the observed behavior.
