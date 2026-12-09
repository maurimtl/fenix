# Location rules that match where the person will work

## Spec

*Status: approved 2026-11-20*

### Problem / motivation

The remote verdict `onsite` means "on-site or hybrid" anywhere, and `classify` filters every `onsite` and `us_only` job. So:
- On-site and hybrid roles in the person's own country are filtered: Power Factors (Brossard QC, fit 70), four Toronto/Ontario hybrid roles at fit 55, about 30 more.
- The person's exceptions (relocate to SF/NYC for OpenAI or Anthropic; Toronto for Big Tech and Stripe) are prose the hunt session reads, but no verdict can express "on-site, and an exception covers it", so those roles land in Filtered out. OpenAI Product Growth (fit 75) sat there 10 days.
- About 5 roles listed "Remote, Canada" were saved as `onsite` or `us_only` (Jerry, Teladoc, Dexcent, commonsku, Affirm).

### Scope

In:
1. Two new remote verdicts, both passed by `classify`:
   - `home_onsite`: on-site or hybrid in the person's home country.
   - `exception_ok`: on-site or hybrid elsewhere, covered by one of `settings.exceptions`; `remoteEvidence` names the exception.
2. A home-country pay floor: `settings.homeFloorUsd` (the owner: 200,000). It applies when the verdict is `home_onsite` or the posted pay is in the home country's currency (CAD); otherwise `floorUsd` (250,000) applies.
3. The hunt and apply skills use the verdicts: the hunt checks exceptions before saving any `onsite`, and a role whose listing says remote in the home country is never `onsite` or `us_only`.
4. The owner's settings: `remoteRule` says on-site or hybrid anywhere in Canada counts; the Big Tech and Stripe Toronto exceptions are removed as redundant; the OpenAI/Anthropic relocation exception stays; `homeFloorUsd: 200000`.
5. Repair of stored jobs: a one-off script re-checks every job filtered on location (Canadian location → `home_onsite`; OpenAI or Anthropic in SF or NYC → `exception_ok`; "Remote" with a Canadian place → `country_ok`), re-classifies agent-set stages, leaves person-set stages alone, and prints every change before writing.

Out:
- Re-judging fit scores.
- Other countries' floors beyond the one home floor.

### Success criteria

- `pnpm check:jobs` passes with new cases: `home_onsite` at $190k USD → filtered on pay; at $210k → shortlisted; CAD 280k (≈ $201.6k USD) remote `country_ok` → shortlisted; USD 240k `country_ok` → filtered (US floor); `exception_ok` at $300k → shortlisted; `onsite` and `us_only` still filtered.
- After the repair: Power Factors and the Toronto hybrid roles are in Found or Shortlisted; OpenAI Product Growth stays Shortlisted; Hello Heart (`us_only`) stays filtered; `pnpm check:data` green.
- The next hunt report shows no Canadian role filtered for location.

### Approach

New verdicts carry the session's judgment to the classifier; the code doesn't guess from company names (a name rule would wrongly match "Ode with Anthropic"). The repair script is the only place location text is pattern-matched, and it prints its list before writing.

Rejected: a code rule matching company names to exceptions (misfires on look-alike names, can't read "SF or NYC" from free text reliably).

### Open questions

None.

## Plan

### File map

| path | responsibility | new/modified |
|---|---|---|
| `lib/store/schemas.ts` | `REMOTE_VERDICTS` gains `home_onsite`, `exception_ok`; `settingsSchema` gains `homeFloorUsd` (optional) | modified |
| `lib/jobs/schema.ts` | the job input enum accepts the two verdicts | modified |
| `lib/jobs/classify.ts` | `floorFor(facts, settings)`; the new verdicts pass; the home floor for `home_onsite` or pay in the home currency | modified |
| `lib/jobs/config.ts` | `HOME_CURRENCY` (CA→CAD, US→USD, GB→GBP, …) if no such map exists | modified |
| `lib/jobs/format.ts` | labels and tones for the two verdicts; `stageHint` names the right floor | modified |
| `app/p/[profile]/jobs/[id]/page.tsx`, `components/job-card.tsx` | the pay gauge uses `floorFor` | modified |
| `scripts/check-jobs.ts` | the spec's cases | modified |
| `scripts/repair-location.ts` | one-off: re-verdict and re-stage jobs filtered on location; `--write` to apply | new |
| `.claude/skills/fenix-hunt/SKILL.md`, `.claude/skills/fenix-apply/SKILL.md` | the verdict list and the exception check | modified |
| `data/<owner>/profile.yaml` (via `pnpm fenix set-profile`) | `remoteRule`, exceptions, `homeFloorUsd` | modified |
| `CLAUDE.md`, `docs/architecture.md` | the verdicts and the home floor | modified |

### Tasks

**1. Verdicts, home floor, classify.**
- Add `home_onsite` and `exception_ok` to `REMOTE_VERDICTS` and to the input enum.
- Add `homeFloorUsd: z.number().int().nonnegative().nullish()` to settings.
- `floorFor({ remoteVerdict, currency }, settings)` returns `homeFloorUsd` when it's set and (verdict is `home_onsite`, or `currency` is the home country's currency); otherwise `floorUsd`.
- `classify` filters only `us_only` and `onsite` on location, and compares pay against `floorFor`.
- Labels: `home_onsite` "On-site or hybrid in <country>" (pass); `exception_ok` "On-site, covered by an exception" (pass).

Reuse: `toUsd` and `FX_TO_USD` exist; grep for a country→currency map first, and add one only if none exists.
Files: `lib/store/schemas.ts`, `lib/jobs/schema.ts`, `lib/jobs/classify.ts`, `lib/jobs/format.ts` (+ `config.ts` if needed).
Verification: `pnpm check:jobs` with literal cases:
- `home_onsite` at 190,000 USD → FILTERED_OUT `comp:190000`;
- `home_onsite` at 210,000 USD → SHORTLISTED;
- `country_ok` at 280,000 CAD (201,600 USD) → SHORTLISTED;
- `country_ok` at 240,000 USD → FILTERED_OUT `comp:240000`;
- `exception_ok` at 300,000 USD → SHORTLISTED;
- `exception_ok` at 240,000 USD → filtered (US floor);
- `onsite` and `us_only` → filtered on remote;
- with no `homeFloorUsd`, the CAD case uses `floorUsd` and is filtered.

Plus `tsc`. Commit.

**2. The pay gauge and hints use the right floor.** The job page's `CompGauge` and the job card use `floorFor(job, settings)`; `stageHint` keeps naming `floorUsd`, since it is the general line.
Files: the page, `components/job-card.tsx`.
Verification: `tsc`, lint; curl a CAD job's page and see the gauge's floor value at 200k. Commit.

**3. Settings.** Run `pnpm fenix set-profile <owner> <yaml>` with:
- `homeFloorUsd: 200000`;
- `remoteRule`: "Remote and hiring in Canada (or North America, or anywhere); on-site or hybrid anywhere in Canada; or the employer sponsors a US work visa. No US work authorization.";
- `exceptions`: only the OpenAI/Anthropic relocation line.

Verification: `pnpm check:data`; the profile reads back with the three values. Data repo commits itself.

**4. Repair script.** `scripts/repair-location.ts <person> [--write]`. For every job with `filterReason` starting `remote:`:
- `locationText` or `remoteEvidence` names a Canadian place (provinces, major cities, "Canada"), and a US city doesn't come first in `locationText`:
  - "remote" in the location → `country_ok`;
  - otherwise → `home_onsite`.
- Company matches `^openai$|^anthropic$` (exact, case-insensitive) and the location names San Francisco or New York → `exception_ok`, with evidence "Exception: will relocate to SF or NYC for OpenAI or Anthropic".
- Otherwise unchanged.

For a changed job:
- set `remoteVerdict` (and, for the repair, keep the old evidence plus a "Re-checked 2026-11-20:" line);
- re-run `classify` with the person's settings;
- if `stageSetBy` is `agent`, move the stage with `moveStage` and set `filterReason`;
- if `stageSetBy` is `user`, change only the verdict and list the job as "left where you put it".

It prints one line per change (old → new verdict, old → new stage, fit, company, title). Without `--write` it writes nothing. Reuse `upsertJob`'s pieces (`classify`, `moveStage`, `writeJob`, `commitProfile` under `withProfileLock`); export `moveStage` if it's private.
Files: the script, `lib/jobs/repo.ts` (export only).
Verification: a dry run lists Power Factors → `home_onsite` → FOUND or SHORTLISTED, the Toronto hybrid roles, OpenAI Product Growth → `exception_ok` (stage stays Shortlisted, it is user-set), and Hello Heart is not listed. Show the list to the owner, then `--write`. Then `pnpm check:data`. Commit the script.

**5. Skills.**
- `fenix-hunt` remote verdict list: add both verdicts. `onsite` becomes "on-site or hybrid outside the home country and not covered by an exception". Before saving `onsite`, read `settings.exceptions`. A listing that says remote in the home country is never `onsite` or `us_only`.
- The report: "Canadian roles filtered for location" should be zero; any is a bug to report.
- `fenix-apply`: relocation answers come from `exception_ok` evidence.

Verification: grep both skills for the old one-line `onsite` rule (gone); `pnpm check:hunt` passes. Commit.

**6. Docs.** `CLAUDE.md` and `docs/architecture.md` name the two verdicts and the home floor. Verification: lint, tsc, all checks. Commit.

### Premises

- `lib/jobs/repo.ts:44` — `classify` has one caller, `upsertJob`, which passes the full settings from `getSettings`.
- `lib/jobs/classify.ts:44` — location filtering is the single `us_only || onsite` check.
- `lib/jobs/format.ts:57, 93` — `remoteLabel` and `REMOTE_TONE` are exhaustive switches/records over `RemoteVerdict`, so tsc flags any missed verdict.
- `lib/jobs/schema.ts:32` — the input enum lists verdicts separately from `REMOTE_VERDICTS`.
- `scripts/fenix.ts` `set-profile` merges `settings` shallowly and validates with `profileSchema`.
- The hunt scanner (`.claude/skills/fenix-hunt/*.py`) has no floor or verdict logic (grepped `floor`, `onsite`).

### Risks

- **Pattern-matching in the repair** can mislabel a job whose text mentions Canada in passing ("not open to Canada"). Mitigation: the dry run is shown to the owner before `--write`; matching looks at `locationText` first.
- **Pay posted in USD for a Canadian on-site role** uses the home floor (the verdict decides), which is the intent.

### Out of scope

- Re-judging fit; floors for other countries.

### Robustness review

Skipped: 6 tasks with every premise grepped in this session (classify's single caller, the exhaustive label switches, the separate input enum, no floor logic in the scanner), and the one risky step (the repair) prints its full list for the owner before writing.

## Status

- in-progress: task 1
- done: task 1: check:jobs 122/122 (11 new floor/verdict cases), check:store 24, tsc and lint clean; added HOME_CURRENCY to config.ts (no map existed); the onsite label now reads "On-site or hybrid outside <country>", c31c959
- in-progress: task 2
- done: task 2: tsc and lint clean; curl: a CAD country_ok job's gauge reads "vs $200k floor", a USD one "vs $250k floor" (checked after task 3's settings), 1a5c47e
- in-progress: task 3
- done: task 3: set-profile applied homeFloorUsd 200000, the new remoteRule, exceptions down to the OpenAI/Anthropic line; profile reads back with all three; check:data ok; data repo 6b7bb14
- in-progress: task 4
- amended task 4: the write is `reverdictJobs(profile, changes, write)` in lib/jobs/repo.ts (lock, classify, moveStage for agent stages, one commit), not an exported moveStage; the dry run and the write share it. Jobs are selected by verdict (onsite/us_only), not filterReason, since user-moved jobs (OpenAI Product Growth) no longer carry a remote reason. Matching reads locationText only (evidence mentions Canada in passing); a Canadian place counts only before any US place; "remote" means country_ok only when no US place is named (Stripe Mobile: Toronto office, remote in Spain/US → home_onsite). Script: `pnpm repair:location`, 158d856
- task 4 dry run: 61 verdicts change, 40 stages move; Power Factors → FOUND, Toronto hybrid roles → FOUND/SHORTLISTED, OpenAI Product Growth → exception_ok and stays SHORTLISTED (user-set), Hello Heart not listed. --write waits for the owner.
- done: task 5: old one-line onsite rule gone from fenix-hunt; check:hunt 152/152, e215b17
- done: task 6: CLAUDE.md and architecture name the verdicts, the home floor and repair:location; lint, tsc, check:jobs 122, store 24, hunt 152, isolation 31, resolve, tailor, templates 32 green, 1824216
- review: 6 of 7 findings fixed (ambiguous Canadian names, short US list, hard-coded exception now gated on settings.exceptions, stale remote: reason on kept stages, Shortlisted hint and empty-board text name the floor per job, euro home currencies); the 7th (onsite label on unrepaired Canadian jobs) is closed by the repair --write. Dry run unchanged: 61 verdicts, 40 stage moves. 48aa570
- done: task 4: repair:location --write, data repo 728a25f: 61 verdicts, 40 stage moves; a re-run changes 0; Power Factors home_onsite FOUND, OpenAI Product Growth exception_ok SHORTLISTED (user-set, kept), Hello Heart us_only FILTERED_OUT; check:data ok; Power Factors page shows "On-site or hybrid in Canada" and the $200k floor
- final: 48aa570, 6/6 tasks done. Open choice for the owner: fit doesn't affect Shortlisted, so low-fit OpenAI roles sit there
