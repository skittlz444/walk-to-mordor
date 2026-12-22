# Design

## Context

See `proposal.md` for motivation.

Current `main` (after PR #564 merged on 2026-12-21) pins `typescript: "6.0.3"` with
`@typescript-eslint/eslint-plugin` and `@typescript-eslint/parser` at `^8.76.0` and
`ts-jest` at `^29.4.15`. The only TypeScript consumers in the repository are:

- `npx tsc --noEmit` in `.github/workflows/lint.yml` and `tsc` in `npm run check`,
  both using `tsconfig.json` (`module: esnext`, `moduleResolution: bundler`,
  `strict: true`, `types: ["./worker-configuration.d.ts"]`).
- `typescript-eslint` (`eslint.config.mjs:13-14`), which imports `typescript`.
- `ts-jest` (`jest.config.json:48,51`), which imports `typescript` for `tsconfig.jest.json`.
- No repository source, script, or workflow imports the TypeScript compiler API directly.

Dependabot PR #566 (`typescript` 6.0.3 → 7.1.2) demonstrates the split at its
current head (`afaa248b` at review time):

- Passing: `npx tsc --noEmit`, client Vitest, E2E, Legacy UI, and Workers Builds.
- Failing: CI ESLint (`typescript-eslint does not support TS 7.0.`) and Backend Tests
  (`The TypeScript compiler "typescript" (version 7.1.2) does not expose the JavaScript
  compiler API required by ts-jest.`; 80/80 suites failed to load).

TypeScript 7.0's release post ("Running Side-by-Side with TypeScript 6.0") publishes
`@typescript/typescript6`, which re-exports the TypeScript 6 API and exposes a `tsc6`
binary so it can coexist with TypeScript 7's `tsc`. It recommends npm aliases:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

Registry facts verified for this design:

- `@typescript/typescript6` latest is `6.0.2` (versions 6.0.0–6.0.2); it depends on
  `"@typescript/old": "npm:typescript@^6"`, has `main: ./lib/typescript.js`, and only
  the `tsc6` binary.
- `typescript` 7.1.2 is the native compiler (`bin.tsc`); `@typescript/native` is not a
  published package — it is the alias name consumers create.
- `typescript-eslint` 8.76.0 (latest) and canary 8.76.1-alpha.23 still throw when
  `typescript` reports major >= 7; peer range is `>=4.8.4 <6.1.0`; issue #10940 is open.
- `ts-jest` 29.4.15 (latest) has peer `typescript: ">=4.3 <7"`; no 30.x release is
  published (`next` dist-tag is still 29.0.0-next.1); issue #5366 tracks TS 7
  compatibility.

## Goals / Non-Goals

**Goals:**
- Make `npx tsc` / `npm run check` use the native TypeScript 7.1.2 compiler.
- Keep `typescript-eslint` 8.76.0 and `ts-jest` 29.4.15 working against the TypeScript 6
  compiler API without replacing either tool or editing their configs.
- Keep the change to `package.json` and `package-lock.json` with no app behavior change.

**Non-Goals:**
- Migrating lint or Jest to the TypeScript 7.1 API (`typescript/sync`) or replacing
  ts-jest with a transpile-only transformer.
- Changing tsconfig files, ESLint rules, Jest configs, or CI workflows.
- Raising TypeScript past 7.1.2 or tracking nightlies.

## Decisions

### Decision 1: Official alias pair, no tooling replacement

Use:

- `"@typescript/native": "npm:typescript@^7.1.2"`
- `"typescript": "npm:@typescript/typescript6@^6.0.2"`

This is the TypeScript team's documented side-by-side mechanism. `node_modules/.bin/tsc`
comes from `@typescript/native` (TS 7), while `node_modules/.bin/tsc6` and
`require("typescript")` (the TS 6 API) come from the compat package installed under the
`typescript` name. `typescript-eslint`'s peer range `<6.1.0` and `ts-jest`'s `<7` are
satisfied by the compat package's version, while its API is TypeScript 6.

Alternatives rejected:
- **Keep 6.0.3 / wait for upstream**: no immediate benefit; #566 stays blocked. This
  design can later be deleted when TS 7 API support lands (#10940, #5366).
- **Alias `typescript` directly to `npm:typescript@6.0.3`**: both TS 6 and TS 7 ship a
  `tsc` binary, creating a `.bin/tsc` collision; `@typescript/typescript6` avoids it
  with `tsc6`.
- **Replace ts-jest with `@swc/jest` or `babel-jest`, or swap ESLint**: adds
  dependencies and changes transformer/lint behavior; out of scope for a dependency-only
  migration and unnecessary with the official alias.

### Decision 2: Keep existing configs unchanged

`tsconfig.jest.json` keeps `module: commonjs`, `moduleResolution: node`, and
`ignoreDeprecations: "6.0"` because ts-jest compiles through the TS 6 API. TS 7 never
reads that file; `npx tsc --noEmit` uses root `tsconfig.json`, already proven clean on
TS 7.1.2. `client/tsconfig.json` is unaffected.

### Decision 3: Land as a fresh PR that supersedes #566

#566 is a Dependabot branch whose required ESLint and Backend Tests gates fail at its
own head; automation and the implementer must not edit or rebase that branch. Create
a new branch from current `origin/main`
(not from the stale local checkout), commit the dependency change, and open a PR that
states it supersedes #566. After it merges, close #566 (Dependabot also auto-closes
superseded PRs). This keeps the Dependabot PR record intact and avoids force-pushing a
bot branch.

### Decision 4: Lockfile via npm install, verified via npm ci

Run `npm install` (npm 11, lockfileVersion 3) to update `package-lock.json`, then delete
`node_modules` and run `npm ci` to prove the exact CI path. The lockfile delta should
contain only the two alias entries and their transitive TypeScript/platform packages
(including `@typescript/old` under the compat package).

## Risks / Trade-offs

- **Compat package reports 6.0.2, repo previously pinned 6.0.3** → Its
  `@typescript/old: npm:typescript@^6` dependency should resolve the latest TS 6 patch
  (currently 6.0.3), so the actual API likely matches 6.0.3; verify the installed
  `@typescript/old` version and `require("typescript").version` during implementation.
  Only lint/ts-jest consume this API; production typecheck uses TS 7.1.2.
- **`.bin/tsc` could resolve to the wrong compiler** → Verify
  `npx tsc --version` = `Version 7.1.2` and `npx tsc6 --version` = 6.x after install.
  If `npx tsc` is not 7.x, stop and revise rather than merging.
- **Peer resolution errors with aliases** → Run `npm ls typescript @typescript/typescript6
  @typescript/native` and require no `invalid`/peer errors; `npm ci` plus CI are the
  backstop.
- **Generated artifacts could shift** (`worker-configuration.d.ts`,
  `src/generated/asset-versions.ts`, `public/sw.js`) if tooling consults workspace
  `typescript` → Run all lint-workflow checks and require `git status` clean; revert any
  unexpected generated diff and investigate instead of committing it.
- **Node floor** → `typescript@7.1.2` requires Node >=16.20; repo requires >=22 and CI
  uses Node 22. No action.
- **Dependabot may not manage npm-alias bumps as before** → Not a merge blocker.
  Observe the next Dependabot run; if alias updates stop, handle manually or update
  Dependabot config separately.
- **Rollback** → Single revert of the PR restores `typescript: 6.0.3`; no data, API, or
  runtime state is involved.

## Migration Plan

1. Branch from current `origin/main` in a scratch worktree; apply the `package.json`
   alias change and regenerate the lockfile.
2. Run the full verification set below locally.
3. Push normally and open a PR superseding #566; wait for all checks, including
   Workers Builds, to pass at the exact head SHA, then merge with the repository's
   normal merge method.
4. Close #566; note in the report that the alias layer can be removed when
   typescript-eslint and ts-jest support TS 7 natively.

## Open Questions

None blocking. Whether Dependabot will keep proposing alias updates is deferred to the
next scheduled Dependabot run.
