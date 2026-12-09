---
name: fenix-deps
description: "Monthly dependency sweep: report what drifted, apply the safe tiers, route majors to a spec."
disable-model-invocation: true
model: sonnet
---

Ported from: the deps skill of the albren plugin repo (albren-skills@2fd92df)

# Dependency sweep

Gather what drifted, re-justify every pin, sort pending updates into risk tiers, apply the tiers a deterministic gate can prove, and hand majors to `fenix-spec`. End on the gate's verdict, never on prose.

Run it monthly. Skipping two in a row is how a ten-minute minor bump becomes a multi-day major upgrade. The failure it prevents is not a missing channel; it is nobody looking at the channels that already exist.

## Step 0: Load the profile

Read `docs/agents/deps.md` from the repo root. It names this repo's channels, pin tooling, lockstep groups, tiers, gate, package-manager traps, standing holds and any extra sweep steps. Every later step takes its specifics from it.

If it does not exist, build it before sweeping:

1. Copy the shape of [`profile-template.md`](profile-template.md).
2. Fill what the repo shows: the package manager and its lockfile (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `Cargo.lock`, `uv.lock`), every ecosystem with a lockfile, exact pins and overrides in the manifests, the gate (the `Verify:` line, `scripts` in `package.json`, `.githooks/`, CI workflows), and whether an update bot (Renovate, Dependabot updates) is configured.
3. Ask the user, in one numbered list, only for what the repo cannot show: the GitHub `owner/repo` for advisory alerts, which packages change runtime behaviour without a source change (Tier A), which ones only a production build proves (Tier B), and any known lockstep groups.
4. Write the file and show it to the user. Continue once they approve it.

## Step 1: Gather

Run every channel the profile lists (freshness, advisories, the hosting platform's alert feed). They are not redundant: a package-manager audit sees only its own tree, while a platform alert feed also covers other lockfiles (a Rust or Python half). Report each channel's raw output before interpreting it. An advisory with no patch available is a different decision from one with a fix waiting.

## Step 2: Re-derive every pin

A freshness report cannot see a hold: an exact pin or an override looks deliberate, and a sweep that leaves them alone lets an old CVE pin become a ceiling that blocks later fixes. Re-justify every pin each sweep, or move it.

List every exact pin and override with its locked version, the newest release in the same line, the dependents' declared ranges, advisories at both versions, and the commit that introduced it (the profile names the script, if the repo has one). Read that commit: it says whether the pin is a ceiling (a known break) or a floor written as a ceiling (a CVE fix). Decide each row:

- **Orphan** (nothing in the lockfile installs it): delete the override.
- **Named in the profile's standing holds**: check its un-pin condition against the newer release. Met: un-pin and delete the hold entry from the profile. Not met: leave it.
- **In a lockstep group** from the profile: move the group together or not at all, and run the group's check.
- **Floor written as a ceiling**: turn it into a floor at the target version, provided every dependent's range admits it and the target has no advisory.
- **Breaking release only**: Step 6.
- **Config entries naming uninstalled packages**: delete the entry.

Apply the profile's package-manager traps; most of them make a correct-looking edit a silent no-op. Confirm every move in the lockfile, not the manifest. Never re-resolve the whole graph to force one package.

Pins ship in their own commits, separate from the tiers: override floors together, each lockstep group alone.

## Step 3: Tier

Sort every pending update into exactly one tier. Tiers are about what evidence a bump needs, not how big the version jump is.

- **Tier A, behavioural**: packages that change what the program does at runtime with no source file touched (for example, the SDK that serializes model prompts). Bump them alone, in their own commit, so any behavioural check's verdict stays attributable. Packages type-coupled to them ride in the same commit; confirm afterwards that each shared transitive resolves to exactly one version, and name every unrelated package the lockfile moved in the commit message.
- **Tier B, structural**: frameworks, runtimes, native modules, compilers. Local build and tests catch most breakage, but the profile lists the traps that only a production build shows, and when Tier B ships.
- **Tier C, everything else**: types, lint plugins, test libraries, UI libraries. Batch the whole tier into one commit, minus any package the profile says never moves alone.

## Step 4: Apply

**Check a bump's bins first**, whichever step it came from. A release can add a command name that neither the freshness report nor the lockfile diff shows; compare the new version's `bin` with the installed one. A name another dependency already provides is a collision the package manager resolves silently.

Bumps that touch many files (a minor that moves types, lockfile churn that breaks the typecheck in 5+ places) are build-shaped: write the tier as `docs/plans/deps-<yyyy-mm>.md` with a `## Plan` section in the shape `fenix-plan` writes, one task per commit the tiers call for, with the profile's gate as each task's verification, and run `/fenix-build deps-<yyyy-mm>`. Small tiers stay in-session.

One commit per tier, except Tier A, which commits per package (Step 3). Use the profile's update command, which must rewrite the manifest range (a plain update moves only within the existing range, so exact pins and 0.x carets make it a silent no-op). Pass the tier's packages explicitly; never run it on the whole manifest, or it walks the majors Step 6 keeps out. Do not bump lockstep members or overrides here; Step 2 decided them. Majors are not applied here.

After each tier, prove the diff is real: an empty lockfile diff means nothing moved.

## Step 5: Verify

Test a bump in the repo's own tree, never a scratch project: a standalone project resolves its own transitives and bypasses the repo's overrides. Run a real consumer (a test, the build, the script) so import-time failures surface.

Run the profile's gate (by default Fenix's checks: `pnpm lint`, `pnpm exec tsc --noEmit` and every `pnpm check:*` script listed in `CLAUDE.md`). It is the verdict; do not rationalize a FAIL.

- **For an advisory fix, the gate is not the exit condition**: raise the floor, re-run the audit to zero before committing, and check the resolution (the manifest number is the request, not the result).
- **A FAIL that is a behavioural decision is not a fix to make here.** If clearing the error changes runtime behaviour (adopting a new API version behind a type error), it is an upgrade: hold the package back and route it to Step 6.
- **Paid behavioural evals** the profile lists for Tier A are the owner's to run. Never run them or ask about them; list each one once in the final report as owed to the owner.

Then review the sweep's commits once, before reporting: `/code-review <first-sweep-commit>^..<last-sweep-sha>`.

## Step 6: Majors go to a spec

A major is multi-session work: do not apply it here. Open it with `/fenix-spec <name>-upgrade` and stop.

But read the release notes before routing it; a major version number is not evidence of migration work. Triage each major on two questions:

- **What is actually in it?** A breaking change that touches no API this repo calls makes it a Tier C bump with a major's number.
- **How much surface do we expose?** Grep for the package. Used in a few files, entirely through types, it is bounded by the typecheck: apply it in its own commit, run Step 5's gate, and review that commit with `/code-review <sha>^..<sha>`.

Route to a spec when the answer is genuinely open: a framework major, many call sites, or uninformative notes **and** a wide surface. Check the profile's notes on specific majors (blocked upstream, previously tried and rejected) before re-deriving them.

## Step 7: Extra sweep steps

Run any further steps the profile lists (agent CLI toolchain probes, a review-findings loop, mirror checks), in the order given.

## Report

Per channel: what was found. Per pin: the decision. Per tier: what moved and its commit. Majors: routed to a spec or applied, and why. The gate's verdict and the review's result. Anything the profile's standing holds or notes now say differently, updated in the profile.

## Not covered

- The package manager and runtime versions themselves, unless the profile adds them.
- Transitive-only advisories with no upgrade path need an override; record why in the commit message.
- Whether a dependency is still needed at all.
