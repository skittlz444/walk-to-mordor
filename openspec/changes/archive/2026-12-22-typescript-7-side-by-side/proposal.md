# Proposal

## Why

Dependabot PR #566 bumps TypeScript from 6.0.3 to 7.1.2, but TypeScript 7 is the
native Go port and no longer ships the classic JavaScript compiler API that
`typescript-eslint` 8.76.0 and `ts-jest` 29.4.15 depend on. Two required CI gates
(ESLint and Backend Tests) fail at the PR head, and no released version of either
tool supports TS 7 yet (typescript-eslint issue #10940, ts-jest issue #5366).

TypeScript 6.0.3 is already green on current `main`, so there is no urgency to
move. However, the maintainers want to adopt the faster native `tsc` now without
waiting for the lint/test toolchains, using the side-by-side compatibility scheme
published by the TypeScript team with TypeScript 7.0.

## What Changes

- Replace the single `typescript` devDependency with an npm-alias pair:
  - `typescript` → `npm:@typescript/typescript6@^6.0.2`, providing the classic
    TypeScript 6 compiler API and a `tsc6` binary (`tsc6` avoids colliding with
    TS 7's `tsc`).
  - `@typescript/native` → `npm:typescript@^7.1.2`, providing the native
    TypeScript 7.1.2 `tsc` binary.
- Regenerate `package-lock.json` from `package.json` with `npm install`; the
  lockfile gains the alias entries and TypeScript 7 platform packages only.
- Keep `typescript-eslint`, `ts-jest`, and all existing lint, Jest, Vitest,
  tsconfig, and workflow configuration unchanged.
- Supersede Dependabot PR #566 with a fresh PR from current `main`; do not edit
  the Dependabot branch. Close #566 once the new PR merges.
- No application, API, database, or user-facing behavior changes.

## Capabilities

### New Capabilities

None. This is a pure build/developer-tooling dependency change with no
spec-level application behavior; the change sets `skip_specs: true` in
`.openspec.yaml`.

### Modified Capabilities

None.

## Impact

- Affected files: `package.json`, `package-lock.json`.
- Affected tooling: `npx tsc` (now TypeScript 7.1.2) and the GitHub Actions Lint
  job's typecheck step; `npm run check`. `npm run lint` (typescript-eslint) and
  Jest via ts-jest continue to resolve the TypeScript 6 API through the
  `typescript` alias.
- CI gates that must remain green: ESLint, Backend Tests, Client Tests, E2E
  Tests, Legacy UI Tests, and Workers Builds.
- Risk: `@typescript/typescript6` is the official TypeScript-team compatibility
  package; rollback is a single revert of the dependency change.
