---
name: fenix-claude-md-audit
description: "Audit CLAUDE.md / AGENTS.md, .claude/rules, skill frontmatter and the auto-memory store for bloat, drift, contradictions and stale references; diagnostic unless asked to apply."
disable-model-invocation: true
model: opus
---

Ported from: the claude-md-audit skill of the albren plugin repo (albren-skills@2fd92df)

# CLAUDE.md Audit

Audit the always-/conditionally-loaded instruction set with a **mechanical floor** (deterministic checks anyone can rerun) and a **judgment layer** (drift, framing, and mechanism-fit no regex catches).

This is a diagnostic, not a rewrite tool. Flag the exact line, say why it fails, propose a specific fix. Apply only when the user opts in (see Step 6).

**Announce at start:** "I'm running the fenix-claude-md-audit skill."

The rubric is grounded in official Anthropic docs (code.claude.com/docs/en/memory and /best-practices), the Claude-5-generation context-engineering guidance (claude.com/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models — Anthropic cut >80% of Claude Code's own system prompt for Opus 5 / Fable 5 with no eval loss), and the community consensus around them. Where a check cites a hard number (the 200-line target), it's from the official docs; where it cites a heuristic (instruction-count budget), it's flagged as such — directional, not a cliff.

## What's in scope

| Layer | Lives in | Load behavior |
|---|---|---|
| Root project instructions | `CLAUDE.md` / `AGENTS.md` (or .claude/CLAUDE.md when present) | Every session, in full — most expensive |
| Path-scoped / modular rules | `.claude/rules/*.md` | `paths:` frontmatter → only when Claude **reads** a matching file; no frontmatter → every session |
| Nested instructions | `**/CLAUDE.md` in subdirs | On-demand, when Claude reads files in that subdir |
| Person memory (Fenix) | `data/<person>/memory/` — `MEMORY.md` index + per-fact `*.md` files (Claude's own auto-memory is off: `autoMemoryEnabled: false`) | Index: printed by the SessionStart hook for the active person (`FENIX_PROFILE`, or the only profile), capped at 10KB. Files: read on demand |
| Skill discovery surface | `.claude/skills/*/SKILL.md` frontmatter | `description` is always loaded; body is on-demand |

User-global `~/.claude/CLAUDE.md` is out of scope (not the project's to manage) unless the user points at it.

## Step 1 — Mechanical floor (deterministic, always run)

**If the repo has its own instruction check, run it and fold its output into the report** (look in `package.json` scripts and `scripts/` for names like `claude-md:check`, `instructions:check`, `memory:check`). Do not re-implement a check the repo already has. When it has none, run these by hand and say the floor was manual:

1. **Size: lines and words.** Official target is under 200 lines per file, but words track the real always-loaded cost when the file is one long bullet per line. Report lines and words per file.
2. **Density offenders.** Single lines over ~60 words: the bullets to trim or move first.
3. **Dead references.** Every path the instruction files cite must exist (`git ls-files`, `ls`). A stale reference is worse than none. Treat bare filenames, packages and external links as advisory.
4. **Ephemeral references.** A concrete `docs/plans/<name>.md` citation in an instruction file: plans are created and deleted, so instructions point at a stable `docs/*.md`. (A placeholder like `docs/plans/<slug>.md` is fine.)
5. **Glob coverage.** Each `.claude/rules/*.md` `paths:` glob must match at least one real file; an empty glob is a rule that never fires. Path-scoped rules load when Claude **reads** a matching file, not when it writes a new one.
6. **Coverage gaps (informational).** A subtree with no rule glob is a finding only when the root carries heavy always-loaded prose about it.
7. **Pointer validity.** `file.md § "Heading"` citations must match a real heading in the target.

## Step 2 — Judgment audit

Work through each dimension. Pass = note briefly. Violation = exact quote + file:line, severity, specific fix.

1. **Bloat in the always-loaded root.** Every line in `CLAUDE.md` is paid every turn. Per line ask the official litmus: *"would removing this cause Claude to make a mistake?"* If not, cut it. Reference material, file-by-file enumerations, and long explanations belong in a doc the model reads on demand, a path-scoped rule, or a skill — not the root. Note: `@path` **imports do NOT save context** (they load at launch like inline text); only path-scoped rules and skills defer it. Flag any "just @import the big doc" instinct.
2. **Redundancy across the whole instruction set — root ↔ rules ↔ commands ↔ skills ↔ agent frontmatter.** Content stated in two places is paid twice and drifts apart. Cross-reference (a one-line pointer) is good; restating the rule body is the anti-pattern. Do NOT stop at root-vs-rules: a constraint duplicated across `.claude/commands/*.md` and `.claude/skills/*/SKILL.md` call sites is the same failure (the model-override rule once lived in root + five call-site files). When one statement must win, prefer the place where the mistake is actually made (usually the call site or a docs/*.md), and make everything else a pointer.
3. **Action-first framing.** Default to telling Claude what to *do*, then name the wrong path. "Use `pnpm`, never npm/yarn" is the **good** kind (names the specific rejected attractor). A bare prohibition with no positive alternative ("Don't assume") is the anti-pattern — flip it ("State assumptions explicitly; if uncertain, ask"). Keep negatives only where they name a concrete attractor the model would otherwise take.
4. **Staleness / judgment.** Beyond the mechanical dead-ref + ephemeral checks: version numbers, dated post-mortems, "as of <date>" claims, and tool/symbol names that may have moved on. High-risk = anything with a number or a proper name. The mechanical floor only catches refs to *paths*; a ref to a renamed **component or symbol** (e.g. a `Foo.tsx` that became `Bar.tsx`) lands in the soft list at best — read those soft entries, don't wave them through.
5. **Contradictions — required independent pass, not optional.** Conflicting instructions across root + the rule files. Claude won't error on conflict; it picks arbitrarily or satisfies both. This step is **easy to skip and must not be** — run it as a **subagent with fresh eyes** (`subagent_type: "general-purpose"`, told to be coverage-first: surface every candidate contradiction, filter after): hand it the concatenated instruction set and ask *only* for contradictions and near-duplicates. Fresh eyes matter doubly because this skill is self-authored — the author's run will otherwise reproduce the author's priors and "discover" only what they already believed. If you find none, say so explicitly ("ran the contradiction pass, none found") rather than omitting the section.
6. **Mechanism fit — "hooks are CI jobs that feed results back, not prompt text."** CLAUDE.md is a *user message, not enforced config* — no compliance guarantee. So:
   - "Must happen every time" prose (run X before commit, never push without Y) → belongs in a **hook**, not a sentence.
   - Style/format rules a linter / formatter / `tsc` already enforces → delete from prose; the tool is deterministic and instant.
   - **Gate exists but nothing auto-invokes it — the highest-value, easiest-missed case.** A deterministic command can already exist (a lint rule, a check script, the repo's `Verify:` command) yet fire *only when the model remembers to run it*. For each "run X"/"always Y" instruction, grep the actual enforcement surfaces (`.claude/settings.json` hooks, `.githooks/`, CI workflows): if the command exists but no lifecycle event (PreToolUse / PostToolUse / commit / push / Stop) fires it, that instruction is still riding on model memory. Wiring a hook that **feeds its exit code + output back to the agent** (not just runs silently) closes the gap for near-zero cost. Distinguish three buckets in the report: (A) already auto-run — covered; (B) command exists but only fires on memory — HIGH-VALUE, name the hook that would wire it; (C) genuinely a judgment call no gate can adjudicate — leave as prose.
   - Genuine always-true facts and conventions → correctly belong in CLAUDE.md.
7. **Specificity.** Concrete and checkable ("API handlers live in `src/api/handlers/`") beats vague ("keep files organized"). Flag vague directives that give the model nothing to act on.
8. **Untapped official mechanisms.** Note where the project could use a documented feature it isn't: block-level `<!-- -->` HTML comments (stripped before injection — free maintainer notes), the `InstructionsLoaded` hook (logs which rules actually fired — ground-truths the glob-coverage check), `claudeMdExcludes`, `/memory` to inspect what's loaded.
9. **The other always-loaded surfaces — audit them, don't wave them through.** Two surfaces are in scope and get skipped under time pressure; do both explicitly:
   - **The person memory store (`data/<person>/memory/MEMORY.md` + its files)** — audit only the person being worked for (never read another profile's memory); the index loads every session, so it is the highest staleness-risk surface in the set. Memory is a *write→manage→read lifecycle that needs explicit forgetting* — the two failure modes are **hoarding** (store everything, drown the signal) and **amnesia** (prune so hard you lose a rare-but-vital gotcha). Audit on this rubric (sources: code.claude.com/docs/en/memory; the agent-memory literature on consolidation/forgetting):
     - **Index size.** Official hard cap is 200 lines, but a *pointer-heavy* index stays high-signal at **~80–120 lines** — over that, adherence drops and recall noise rises. Report the count against that band.
     - **The keep-test, per entry.** Keep iff **non-obvious AND not reconstructable from the repo/git** (= it materially changes a decision and Claude couldn't infer it from code). Cut anything that fails: version-bump history (`package.json`/git has it), completed-migration logs, shipped-work tombstones (also a violation of the user's own "remove done items, no tombstones" rule — apply it to the index too), and implementation detail that now lives in a `docs/*.md` (point at the doc instead).
     - **The right-home test — a passing entry can still be misfiled.** For each entry that survives the keep-test, ask WHERE it should live. Durable **repo** knowledge — a codebase gotcha, behavior of a dependency or external API the project relies on, a workflow invariant — is better MIGRATED into the repo and then deleted from memory: a path-scoped `.claude/rules/*.md` (loads exactly when the matching files are edited), a `docs/*.md` reference, or root `CLAUDE.md` only if truly always-relevant. Person memory is that person's data (in `data/`'s own repo, not this one) — so knowledge about building Fenix parked there is invisible to the code repo by construction. Reserve the store for what a repo file genuinely can't hold: user preferences and assistant-behavior rules, personal/machine context, and live external state (webhook subscriptions, OAuth console state) a checked-in doc shouldn't assert as current. Migration order follows the evidence rule: write the destination first, confirm it landed, then delete the memory and its index row.
     - **Stale-contradicts-code is worse than a dead link.** An entry that describes a system the code has since changed (e.g. a "we parse `<lang>` tags" note after that path was removed) actively misleads — hunt these by spot-reading entries with a symbol/file/flag name against current code, not just checking that links resolve.
     - **Integrity checks.** Every memory file has an index pointer, every index pointer resolves, and every `[[link]]` names an existing memory. `pnpm check:data` checks the links; also list the files and the index and compare them.
     - **Consolidate near-duplicates — but merge by trigger, not by topic.** Same-topic entries accrete; collapsing them is the "consolidation" half of the lifecycle. Two rules keep it from becoming amnesia: **(a) Read the actual files + map the reference graph BEFORE merging** — the index *oversells* redundancy. An entry that's externally cited (by a skill, a rule, or another memory's `[[link]]`/pointer) is a load-bearing node; folding it dangles the reference, so keep it (or update every referrer). Check both slug forms — `[[wikilinks]]` use the `name:` dash-slug, file pointers use the underscore filename. **(b) Merge only when the merged trigger stays as sharp.** Same rule re-saved, or N instances of one principle → fold to a hub (often one already exists and just accreted spokes — enrich it). Distinct triggers that happen to be thematically adjacent → keep separate; an iron law with a concrete procedure (e.g. "query `information_schema`, paste raw output") loses its value if blurred into a generic "verify things." After folding, delete the absorbed file AND its index pointer, and de-dangle any `[[link]]` that pointed at it.
     - Do not pass this surface with "~N lines, fine" — actually read it.
   - **Skill frontmatter `description`s** — every skill's `description` is always-loaded (the body is not). Sum them; a bloated description is permanent context cost. Flag any that are paragraph-length when a sentence would do.

10. **Claude-5 then→now rules (the context-engineering post).** Audit the always-loaded prose against the five shifts — the models now have the judgment the old guardrails substituted for:
   - *Rules → judgment.* Flag guardrail prose that prescribes generic behavior ("if unsure, stop and ask", "define success criteria", step-by-step conduct rules). Modern models do this unprompted; the prose is pure cost and can actively conflict with harness-level guidance. Keep only rules encoding a repo-specific trap or a user preference.
   - *Examples → interfaces.* Flag worked examples that constrain exploration where a well-named parameter, enum, or gate would carry the same signal. A deterministic gate (a check script, a parity test, typed registry) IS the interface — prose about it can shrink.
   - **The gate-backed cutting rule: prose with a gate behind it can shrink to a pointer; prose with NO gate is the only prose that must stay in full.** For each heavy block, ask: is there a script/test/hook that enforces this? If yes, the block can compress to path→command + a one-clause trap; move the rationale/war-story to the on-demand surface (skill body, docs/*.md). If no, the prose is load-bearing — keep it.
   - *Repeat yourself → say it once* (dimension 2 covers the mechanics).
   - *Everything upfront → progressive disclosure* (dimensions 1 and 11 cover the mechanics).
11. **Entrypoint leanness (skills + rules).** The loaded surface should stay small; long examples, tables, rubrics, and reference walls belong in on-demand sibling files (`references/`, `examples/`), not inlined in the entrypoint.
   - **Skills.** The `description` is always-loaded (dim 9); the body loads on invocation — but a body that inlines a *self-contained reference block* (a full rubric, a big example set) pays that cost on every use. Move it to a `references/*.md` the skill reads when it needs it. A good exemplar keeps its phases in `SKILL.md` and puts the case-specific material in sibling files that only the runs needing them load.
   - **Path-scoped rules.** The whole file loads on every edit of a matching path — so an inlined post-mortem or architecture narrative that already lives in a `docs/*.md` is pure recurring cost. Leave a one-line `Full reference: docs/….md` pointer, move the prose. **Worst combination — flag first:** a rule whose trigger glob is broad (e.g. `app/**/*.tsx`) AND that inlines a procedure duplicated elsewhere — paid often, and redundant.
   - **Evidence rule for any "move X to doc Y" / "already lives in Y" finding (both bullets above, and dimension 1).** A duplication claim is a claim about *two* files. You must have READ Y and be able to **quote the lines that cover X** — forming the claim from a one-sided read (the rule only, never opening the destination) is speculation wearing a finding's clothes. If you have not confirmed the destination covers it, label it **"candidate — destination unverified"**, never a finding, and never a basis for deletion. The tell to self-catch: a finding that names a *destination* ("lives in `docs/…`") but whose evidence is entirely about the *source*.

12. **Skill mechanics — invocation, completion bounds, leading words.** Three levers the dimensions above don't reach.
   - **Invocation is a cost choice with two prices.** Default frontmatter keeps a skill's `description` in context every turn (**context load**); `disable-model-invocation: true` removes it from context entirely, at the price that the *user* must remember the skill exists (**cognitive load**). Per skill, ask: has this ever fired except by someone typing its name? If not, it is paying always-loaded rent for reach nobody uses — flag it. Choose model-invocation only where Claude must reach the skill unprompted, or another skill must. When user-invoked skills multiply past what the user can hold in their head, the cure is one router skill naming the rest, not re-enabling every description. (`user-invocable: false` is the inverse: background knowledge only Claude reaches.)
   - **Every step needs a checkable bound.** A step ending on "understanding reached" lets a run declare done and slip forward, and visible later steps strengthen that pull. Fix in order: sharpen the criterion first (local, cheap); split the sequence only when the bound is irreducibly fuzzy *and* the rush is actually observed. Demand is a second axis, independent of steps — "every modified model accounted for" drives thorough work where "produce a change list" does not, and it binds flat reference just as well ("every rule applied").
   - **Length has three causes; name which one.** *Sediment* (stale layers nobody dared remove) → delete. *Duplication* (one meaning in two places) → collapse to a single source of truth. *Sprawl* (every line live and unique, just too many) → disclose to a sibling file or split by branch. An undifferentiated "bloat" finding tells the author nothing about which cure applies.
   - **A leading word beats a paragraph.** A compact concept already in the model's priors — *tight*, *red*, *tracer bullet*, *frontier* — anchors a region of behavior in one token and recruits the same behavior every time it appears. Flag prose that spells out at length what one such word carries, and the inverse: a word too weak to beat the default (*be thorough*) is a no-op wearing a technique's clothes, and the fix is a stronger word, not more sentences.
   - **A pointer's wording, not its target, decides whether it fires.** For every pointer to must-read material (a root line naming a doc, a skill `description`), check that it opens with the word a request would contain and names each distinct case that should trigger it. A vital doc behind a vague pointer is a variance bug: sharpen the wording first, inline the material only if sharpening fails. (Source: mattpocock/skills `writing-for-agents`.)
   - **Restating the environment is a cache that goes stale.** Prose that repeats a `package.json` script list, a config value, or the directory layout earns its load only when the lookup is expensive. Keep what no file confesses (the reason, the gotcha, the unwritten convention); point at the file for the rest.
   - **Corroborating external rubric** (PostHog, 226 internal skills — x.com/posthog/status/2084345938089316582): descriptions are ROUTERS (when to read / when to use / what it does, ≤3 sentences — matches dim 9's frontmatter check); be precise about goal/constraints/underivable context but ambiguous about steps ("skills are a superset of code" — over-specified steps strip the judgment); skills ROT — split durable structure from volatile content and **regenerate rather than patch**; worthiness bar: done 3× + will do 3 more + agent does it badly by default. And the crystallization principle: behavior an agent repeatedly re-derives through nondeterministic reasoning should become deterministic code (a script or gate), not a longer prompt.

## Step 3 — Severity calibration

Separate **active errors** from **degradation risk** — don't lump them, it flattens the signal.

- 🔴 **Critical (active error — something is wrong right now):** a hard dead ref, a concrete `docs/plans/` ephemeral ref, a contradiction, a glob that matches nothing, a "must happen every time" rule living in prose instead of a hook. These mislead on the next task. Fix.
- 🟡 **Moderate (degradation risk — erodes adherence over time):** root↔rules redundancy, a bare prohibition that should be action-first, a stale-but-harmless note, a vague directive, **and bloat** (over the line/word budget). Bloat is moderate *by default* — escalate to 🔴 only with concrete evidence the set is already past the budget AND instructions are being dropped (e.g. Claude repeatedly ignores a real rule). Don't pre-escalate bloat to critical just to make the report feel urgent.
- 🟢 **Minor (polish):** density trims on a single bullet, an `@import` that could be a rule, a missed `<!-- -->` opportunity, an overlong skill description.

Placement scales it: a stale ref in the always-loaded root is worse than the same ref in a rarely-read rule file. When in doubt: *does this line make Claude more likely to do the right thing on the next task?* If no, it's a finding.

## Step 4 — Instruction budget read

After the line items, give one paragraph on the **whole set**: total always-loaded weight (root + no-`paths` rules + MEMORY.md head), how it tracks against the ~150–200-instruction adherence budget (heuristic, not a measured cliff; note Claude Code's Claude-5-era system prompt was cut by >80%, so the harness now spends far less of the budget than it used to — the repo's own instruction set is likely the dominant spender), and the single highest-leverage move. The headline is almost always "trim the always-loaded root," because the modular `.claude/rules/` architecture only pays off if the root stays lean. Also report the root's character count against the ~40,000-char oversized-memory warning floor.

## Step 5 — Output

```
# CLAUDE.md Audit

**Overall read:** [1-2 sentences. Is the set healthy? Single biggest issue?]

## Mechanical floor (repo check or manual)
- Sizes: [file → lines / words, flag root over budget]
- Dead references: [hard list, or "none"] (+ note soft/advisory count)
- Ephemeral refs: [docs/plans/ citations, or "none"]
- Glob coverage: [empty globs, or "all match"]
- Coverage gaps WITH heavy root prose: [or "none"]
- Contradiction pass: [ran via subagent — findings, or "none found"]
- MEMORY.md + skill descriptions: [checked — findings, or "clean"]

## 🔴 Critical
| Dimension | File:line | Quote | Problem | Fix |
|---|---|---|---|---|

## 🟡 Moderate
[same table]

## 🟢 Minor
[same table]

## Instruction budget
[one paragraph per Step 4 — total weight, vs budget, highest-leverage move]
```

## Step 6 — Apply (opt-in only)

Default is diagnostic. If the user asks to apply:
- Do the **mechanical + framing fixes first** (dead-ref repairs, prohibition→action-first flips) — low-risk, mechanical.
- Treat **bloat trims** as higher-judgment: show the diff per file before committing. Moving content out of root means it must land somewhere it still loads when relevant (a rule, a doc the model reads, a skill) — never silently dropped. **Before removing anything as "duplicated", open the destination and confirm it covers what you're cutting — quote the covering lines in the diff rationale.** A diagnosis finding may have asserted duplication from a one-sided read (Step 2 dim 11); treat every such finding as a candidate to verify, not a license to delete. When only *part* is duplicated, trim only that part and keep the rest inline.
- When migrating a rule from root into `.claude/rules/`, leave a one-line pointer in root if the rule is broadly relevant, and confirm the destination glob actually matches the files it should.
- After edits, re-run the Step 1 floor to confirm word count dropped and no new dead/ephemeral refs or empty globs were introduced.
- Commit by pathspec, then run `/code-review <first-apply-commit>^..<last-apply-sha>` once over the apply commits — the opt-in to apply is the opt-in to its review.
