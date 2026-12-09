# Deps profile

Read by `fenix-deps`. Specifics only; the method lives in the skill. List credential variable names, never values.

## Context

- Package manager and lockfiles: 
- Update bot: (none / Renovate / Dependabot, and why)
- Where the strongest gates run: (pre-push hook, CI)

## Channels

- (command, and what it sees that the others do not)
- Other ecosystems: (lockfile path, update command for one crate/package)

## Pins

- Pin listing script: (command, or "none: list by hand")
- Lockstep groups: (packages, and the check to run after moving them)
- Package-manager traps: (edits that silently move nothing)

## Tiers

- Tier A (behavioural): (packages; type-coupled packages that ride along; the behavioural check and who runs it)
- Tier B (structural): (packages; production-only traps; when Tier B ships; the health probe after)
- Tier C rules: (packages that never move alone, and the check)

## Apply and verify

- Update command: (must rewrite the manifest range)
- Gate: (default: `pnpm lint`, `pnpm exec tsc --noEmit`, the `pnpm check:*` scripts)
- Advisory proof: (audit command that must reach zero)

## Notes on specific majors

- (package: blocked upstream / tried and rejected / routine within a release line)

## Extra sweep steps

- (none)

## Standing holds

- (package pinned to version, date: why, and the exact un-pin condition and check)

## Not covered

- (what this repo leaves out of the sweep, and why)
