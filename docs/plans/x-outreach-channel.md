# Log outreach sent on X

## Spec

*Status: approved 2026-11-24*

### Problem / motivation

Messages the person writes and sends themselves (first case: the 2026-11-24 X DM to Alex Miller, Cloudflare ETI, job `jmwv9pm2p5a0fc15af4f3`) have nowhere to go but the job's notes. The outreach log takes only `linkedin_message`, `linkedin_connect` and `email`, records a "sent" mark only against a draft the warm-route skill saved, and that save refuses numbers not in the career record ("#2", "#4", "15 minutes" would be refused). Fenix has no follow-up reminders; what logging gets is a dated sent/replied record on the Warm route tab and the "Already contacted … for <role>" banner on the person's other jobs at that company.

### Scope

In:
- Channel `x_message` (label "X message"); optional `xUrl` on a contact.
- A third request on `POST /api/p/<p>/jobs/<id>/outreach`: record a message already sent — `{ sent: { name, title?, linkedinUrl?, xUrl?, email?, relation, channel, text, at } }`. It adds (or keeps) the contact and a sent log entry with the exact text. No number check: it records what went out. Skill drafts (`PUT`) keep the check.
- A job with no outreach record gets one created by that request, with no `checkedAt`.
- `checkedAt` becomes optional. Without it the tab says "Not checked yet" and never "Nobody found at this company"; the long-shot rule and the "nobody found" line on the job page need a check date as today.
- The tab's "Sent earlier" list gets a Replied mark and undo.
- Migrate the Cloudflare DM: log it as `x_message` to Alex Miller (`hiring_team`, https://x.com/alexlmiller) at 2026-11-24, then drop the DM text from the job's notes, keeping the CV reminder.

Out: the warm-route skill searching X; follow-up reminders; a form on the page for logging a message (Claude logs through the API when told "sent").

### Success criteria

1. Logging the Cloudflare DM returns 200; the job file has one `sent` log entry with channel `x_message` and the exact text.
2. `/p/mauricio/jobs/jmwv9pm2p5a0fc15af4f3?tab=warm-route` shows "Not checked yet" and lists Alex Miller · X message · 2026-11-24 under Sent earlier; Replied records a reply; undo removes it.
3. A logged message with unbacked numbers is accepted; a `PUT` draft with unbacked numbers still returns 422 (new cases in `check:jobs` / `check:store`).
4. A later warm-route `PUT` on the job replaces contacts and drafts and keeps the X log entry.
5. `pnpm exec tsc --noEmit`, `pnpm lint`, `check:data`, `check:claims`, `check:jobs`, `check:store` pass.

### Approach

Add the "record a sent message" request beside the existing sent/replied mark; it reuses the log's copy-of-text design, under which a sent entry without a draft already exists ("Sent earlier") and can already take a reply in `addLogEvent`.

Rejected: saving the DM as a skill draft (number check refuses it; the skill's `PUT` replaces all drafts); leaving it in notes (no reply mark, not seen by other jobs at the company).

Judgment calls: Alex is `hiring_team`, so the ask-first wait doesn't apply; hand-logged messages skip the number check; no page form for now.

### Open questions

- Log id for a hand-logged message: `<contactId>#<channel>@sent` keeps one send per contact and channel per job, same as drafts. A second X DM to the same person on the same job would be a no-op; accepted for now.

### Research notes

- None needed: internal schema, API and UI on our own data.

## Plan

Open question resolved (changed after review): a hand-logged message goes in the log only, with no contact and no draft. Its `draftId` is `hand:<contactId>#<channel>#<at>`, so every message gets its own entry, a retried request with the same `at` is a no-op, and the existing Replied/Undo code (which pairs entries by `draftId`) works unchanged. `at` is required in the request for that reason.

### File map

| path | responsibility | new/modified |
|---|---|---|
| `lib/store/schemas.ts` | `x_message` channel; `xUrl` on a contact; `checkedAt` optional | modified |
| `lib/jobs/outreach.ts` | `contactId` keys on `xUrl` after `linkedinUrl`; new pure `recordSent(o, input, at)` | modified |
| `lib/jobs/schema.ts` | `outreachSentSchema` for the request body | modified |
| `lib/jobs/repo.ts` | `recordSentOutreach(profile, id, input, now)`: lock, create the record if absent, write, commit | modified |
| `app/api/p/[profile]/jobs/[id]/outreach/route.ts` | `POST { sent }` branch beside `{ draftId, event }` | modified |
| `components/outreach-panel.tsx` | "Not checked yet"; X label and link; Replied/Undo on Sent earlier | modified |
| `app/p/[profile]/jobs/[id]/page.tsx` | "nobody found" line only when `checkedAt` is set | modified |
| `scripts/check-jobs.ts` | cases for `recordSent`, `contactId` with `xUrl`, optional `checkedAt` | modified |
| `.claude/skills/fenix-warm-route/SKILL.md`, `CLAUDE.md` | how to log a message the person wrote and sent | modified |

### Tasks

1. **Schema and pure logic.** Add `x_message` to `OUTREACH_CHANNELS` and `CHANNEL.x_message = "X message"` in `components/outreach-panel.tsx` (its `Record` over channels fails tsc otherwise). Add `xUrl: optStr` to `outreachContactSchema` (for the warm-route skill's contacts) and `url: optStr` to `outreachLogSchema` (the person's profile link on a hand-logged entry). Make `outreachSchema.checkedAt` `isoDate.nullish()`. In `lib/jobs/outreach.ts`, `contactId` returns `x:<lowercased pathname>` for an `xUrl` when there is no `linkedinUrl`. Add `recordSent(o, { name, title, linkedinUrl, xUrl, email, relation, channel, text, at })`: `draftId = hand:<contactId>#<channel>#<at>`; if `<draftId>@sent` exists return `{ logged: false }`, else push `{ id, draftId, event: "sent", at, to: name, relation, channel, text, url: linkedinUrl ?? xUrl ?? null }`. No contact is added, no number check. Reuse: `contactId`; log id format from `addLogEvent` (grepped `log.push`: only `addLogEvent` writes entries). Tests (literal expected values): X contact id `x:/alexlmiller`; `recordSent` then `addLogEvent(o, draftId, "replied")` logs a reply; same input twice → second `logged: false`; a different `at` → a second entry; text with "47%" stored as is; `o.contacts` stays empty; `outreachSchema.parse({})` succeeds and `isLongShot` is false for it.
   Files: `lib/store/schemas.ts`, `lib/jobs/outreach.ts`, `components/outreach-panel.tsx` (label only), `scripts/check-jobs.ts`. Verify: `pnpm check:jobs` and `pnpm exec tsc --noEmit` pass. Commit.

2. **API.** `outreachSentSchema` in `lib/jobs/schema.ts`: `name` 1–200, `title`/`linkedinUrl`/`xUrl`/`email` optional, `relation` and `channel` enums from the store, `text` 1–5000, `at` required ISO datetime. `recordSentOutreach` in `repo.ts` runs under `withProfileLock`, creates `{ searches: [], contacts: [], drafts: [], log: [] }` when the job has no outreach, calls `recordSent`, writes and commits only when logged (message `warm route for <company> - <title>: logged a sent message`). The route's `POST` parses `{ sent }` first, then the existing mark schema. Writes: a retry or double submit with the same `at` is a no-op by log id; a concurrent mark waits on the profile lock; a warm-route `PUT` afterwards keeps `log` (`saveOutreach` copies `prev.log`) and keeps `checkedAt` from the PUT. Surfaces: the API only; the page has no form (out of scope).
   Verify on a throwaway profile (`pnpm fenix create-profile --scratch xtest`, a job posted to it): `POST { sent }` → 200 `{ logged: true }`; repeat with the same `at` → `{ logged: false }`; missing `at` → 400; text with "47%" → 200; `PUT` with a draft containing "47%" → 422; `PUT` with no drafts → job's log still has the sent entry. Then `pnpm fenix remove-scratch xtest`. Commit.

3. **Warm route tab.** Header: "Checked <date>" only with `checkedAt`, else "Not checked yet". Plan line: without `checkedAt`, show it only when `askFirst`; never "Nobody found at this company." Contact link prefers `linkedinUrl`, then `xUrl`. Sent earlier rows link the name to `url` when set, and get Replied (when no reply) and Undo (reply first, else send) calling the existing `POST`/`DELETE`. Job page line 136: require `checkedAt` for the "nobody found" line.
   Files: `components/outreach-panel.tsx`, `app/p/[profile]/jobs/[id]/page.tsx`. Verify: `tsc` and `pnpm lint` clean; manual on the scratch profile from task 2 before removing it: open `/p/xtest/jobs/<id>?tab=warm-route`, expect "Not checked yet", the X row under Sent earlier, Replied then Undo working. Commit.

4. **Docs for the skills.** In `fenix-warm-route/SKILL.md`, a short section: when the person says they sent a message the skill didn't draft (any channel, X included), `POST …/outreach { sent: {…} }`; Claude still never sends. Line ~51's contact fields gain `xUrl`. In `CLAUDE.md`'s warm-route bullet, add that a message the person wrote and sent is logged the same way. Verify: `pnpm check:data` passes. Commit.

5. **Move the Cloudflare DM.** `POST /api/p/mauricio/jobs/jmwv9pm2p5a0fc15af4f3/outreach` with `sent`: Alex Miller, title "ETI, Cloudflare" (dropped: no contact is stored), `xUrl` https://x.com/alexlmiller, `hiring_team`, `x_message`, the exact text, `at` 2026-11-24T22:30:00Z. `PATCH` notes to keep only the CV reminder and the Chief of Staff line. Verify: success criteria 1 and 2 on the real job (the job file shows the entry; the tab shows it; Replied then Undo leaves it sent only).

### Premises

- `lib/jobs/repo.ts saveOutreach` — copies `prev?.log` into the new record (keeps sends across a PUT).
- `lib/jobs/outreach.ts addLogEvent` — accepts `replied` for a sent entry whose draft is gone (`draft || sent`).
- `lib/store/validate.ts` (~line 205) — checks numbers in `outreach.drafts` only, not in `log`; hand-logged entries raise nothing in `check:data`.
- `app/p/[profile]/jobs/[id]/page.tsx` — the Warm route tab shows whenever `job.outreach` exists (`jobTabs({ outreach: !!job.outreach })`).
- `lib/jobs/outreach.ts isLongShot` — already requires `checkedAt`.
- `scripts/fenix.ts` — has `create-profile --scratch` and `remove-scratch`.

### Risks / unknowns

- Making `checkedAt` optional: readers are `outreach-panel.tsx:67` and `page.tsx:137` (task 3), `outreach.ts:72` (already guarded); `repo.ts` reads the PUT's own required `checkedAt`. Between tasks 1 and 3 an unchecked record would show "Invalid Date"; none exists until task 2.
- Tradeoff named: `{ sent }` rides on the existing `POST` (marks) rather than a new route, the smaller diff; and "never checked" is a missing `checkedAt` rather than a separate flag. Both are read in two places, listed above.
- Hand-logged sends don't add a contact, so `askFirst` (which reads contacts) is unaffected; `askStatus` reads the log, so a hand-logged send to a 1st-degree contact or past colleague still starts the 2-business-day wait.

### Robustness review (2026-11-24)

- Reconstruction: ROBUST (ids built with the existing `contactId` convention).
- Bolt-on: was PATCHWORK (draft-id log ids dropped a second message; a contact made up for the log) → fixed: unique `hand:` ids, log-only entries with `url`. `{ sent }` on `POST` and optional `checkedAt` kept as named tradeoffs.
- Mismatched profiles: was PATCHWORK (skill drafts and the person's own sends forced into one contact+draft shape) → fixed: the person's sends are log-only.
- Altitude: now named under Risks.
- Premises: all 6 HOLD. Added: `CHANNEL` map must change in task 1 for tsc; skill doc line ~51 needs `xUrl`.

### Not yet specified

- None.

### Out of scope

- The warm-route skill searching X: separate spec if wanted.
- Follow-up reminders: Fenix has none; separate spec.
- A page form for logging a message: Claude logs via the API.

### Research notes

- None: internal change.

## Status
- in-progress: task 1
- done: task 1: check:jobs 130/130, tsc 0, lint 0; the checkedAt guards from task 3 moved here so tsc passes, 3bab1a3
- in-progress: task 2
- done: task 2: scratch profile: sent 200 logged, repeat logged:false, no at 400, PUT unbacked 422, PUT clean keeps the X entry, 18c1b3f
- in-progress: task 3
- done: task 3: tsc 0, lint 0; Playwright on a scratch profile: Not checked yet, no Nobody found, X row linked, Replied then Undo, 4f80617
- in-progress: task 4
- done: task 4: check:data ok, d8325c5
- in-progress: task 5
- done: task 5: Cloudflare DM logged (200, logged:true), notes trimmed; tab shows Not checked yet and the X message under Sent earlier. Replied/Undo not clicked on real data (verified on the scratch profile in task 3)
- review: 5 findings fixed (http(s)-only links, short retry-safe ids, ask wait on checked jobs, empty record removed on undo), 061323a. The Cloudflare entry keeps its earlier id format; Replied/Undo use the stored ids, so it works unchanged.
- final: 061323a, 5/5 tasks done
