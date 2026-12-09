# Deps profile

Read by `fenix-deps`. Specifics only; the method lives in the skill. List credential variable names, never values.

## Context

- Package manager and lockfiles: pnpm 10 (`packageManager` in `package.json`), `pnpm-lock.yaml` only. No Python or Rust lockfile; `check:hunt` runs stdlib Python.
- Update bot: none. The sweep is the only channel.
- Where the strongest gates run: `.github/workflows/checks.yml` on push to main and on pull requests (macOS, because `check:templates` measures macOS fonts). Locally, a Claude Code hook (`.claude/hooks/check-before-push.sh`) runs lint and tsc before any `git push`.

## Channels

- `pnpm outdated`: freshness.
- `pnpm audit --prod`: advisories in the production tree. Also run `pnpm audit` for dev tools.
- `gh api "repos/maurimtl/fenix/dependabot/alerts?state=open"`: GitHub's alert feed. It reads the pushed lockfile, so an alert for a version the local lockfile no longer holds clears only after a push.

## Pins

- Pin listing script: none; list by hand: exact versions and `pnpm.overrides` in `package.json`, plus `git log -S'<pin>' -- package.json` for the introducing commit.
- Lockstep groups: `next` + `eslint-config-next` (same version, `eslint-config-next` is exact); `react` + `react-dom` + `@types/react` + `@types/react-dom`; `react-markdown` + `remark-gfm` (both exact). Check after moving a group: `pnpm exec tsc --noEmit` and `pnpm lint`.
- Package-manager traps: `pnpm update <pkg> --latest` is the only form that rewrites the range (plain `pnpm update` stays inside it, and 0.x carets like `@anthropic-ai/sdk ^0.110.0` only move within 0.110.x). Overrides live under `pnpm.overrides` in `package.json`; confirm every move in `pnpm-lock.yaml`.

## Tiers

- Tier A (behavioural): `@anthropic-ai/sdk` (only `lib/ai/tailor.ts` imports it). Its behavioural check is a paid tailoring run, which is the owner's to run; list it as owed.
- Tier B (structural): `next`, `react`, `react-dom`, `typescript`, `eslint` (config-coupled to `eslint-config-next`), `playwright` (changes how PDFs print), `tsx`. Production-only trap: `pnpm build` can fail where `pnpm dev` does not. Health probe after: restart nothing on port 3007 (the owner does that); start a throwaway server from a git worktree on another port with `FENIX_DATA_DIR` set, and run `check:templates` and `check:isolation` against it with `--base`. After a `playwright` bump also run `pnpm exec playwright install chromium`.
- Tier C rules: `liquidjs`, `yaml`, `zod`, `react-markdown`, `remark-gfm`, `@types/*`. `check:templates` after `liquidjs`.

## Apply and verify

- Update command: `pnpm update <packages> --latest` with the tier's packages named.
- Gate: exactly the `run:` steps in `.github/workflows/checks.yml`, whatever they list today (lint, tsc and the `check:*` steps there; `check:banner-api`, `check:closed` and `check:pdfs` are not in it). `check:templates` and `check:isolation` need a server: run them against a throwaway one from a git worktree on another port (`FENIX_DATA_DIR` set) with `--base`. A Claude Code hook also runs lint and tsc before any `git push`.
- PDF proof for `playwright` and rendering-side Tier B bumps: in a worktree at the old commit (`git worktree add --detach .scratch/wt-old <old sha>`, `pnpm install --frozen-lockfile`, `pnpm exec playwright install chromium`), start the old server with `FENIX_DATA_DIR=<main checkout>/data APP_URL=http://127.0.0.1:3017 pnpm exec next dev -p 3017 -H 127.0.0.1`; the new side is the owner's server on 3007, restarted on the new versions. Both sides read the same `data/`, so a difference can only come from the code. From the main checkout, then `tsx scripts/snapshot-app.ts capture <old> --base <old server> --profile <p> --live`, `capture <new> --base <new server> --profile <p>`, `compare <old> <new> --only pdfs`. Back up `.scratch/migration/ids.json` first; `--live` rewrites it. The 238-PDF capture takes about 10 minutes per side.
- Advisory proof: `pnpm audit --prod` reaches "No known vulnerabilities found" and the open-alert feed above is empty after the push.

## Notes on specific majors

- `playwright`: held at 1.61.1 in 08703cc so PDFs print the same; 1.65.2 (9cf196e) printed all 238 of the owner's CV PDFs byte-identical on 2026-12-09, so the hold is lifted. Run the PDF proof on each `playwright` bump.
- `@anthropic-ai/sdk` 1.x (applied 2026-12-09 at 1.19.0): 1.0 moved to API version 2026-10-21 (removed `temperature`/`top_p`/`top_k`, `MessageParam` split by role). `lib/ai/tailor.ts` uses none of those; the typecheck passed. A real tailoring run is the behavioural proof and is the owner's to run.
- `typescript` 7: blocked upstream. `typescript-eslint` 8.75 and `eslint-config-next` 16.5.1 accept `>=4.8.4 <6.1.0`. 7.0 also drops the `tsserver` bin. Unblock when `pnpm view typescript-eslint@latest peerDependencies` admits 7.
- `eslint` 10: blocked upstream. `eslint-config-next` pulls `eslint-plugin-react` 7.37.5, `eslint-plugin-import` 2.32.0 and `eslint-plugin-jsx-a11y` 6.10.2, whose latest releases stop at eslint 9. Unblock when all three admit 10.

## Extra sweep steps

- After the sweep, confirm `CLAUDE.md` still names the right dev port and that the `next dev` upgrade block (`<!-- BEGIN:nextjs-agent-upgrade -->`) is either committed or intentionally left.

## Standing holds

- `minimatch` override `>=7.0.0 <11.0.1 -> ^11.0.1`: the 3.1.x copy under eslint is a different line and is not covered. Un-pin when nothing resolves `minimatch` below 11.0.1 in the lockfile.

## Not covered

- Node and pnpm versions themselves (`engines.node >=22`, `packageManager`).
- Chromium downloads (follow `playwright`).
- Whether a dependency is still needed.
