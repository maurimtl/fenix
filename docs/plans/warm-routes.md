# Warm routes and a deeper hunt

## Spec

*Status: approved 2026-11-20*

### Problem / motivation

Cold applications reach an interview about 3% of the time; referred candidates about 40% (Ashby, 38M applications, 2021–24). The owner's three interviews (The Trading Floor, handl.io, Nubank) came through a small local posting, a personal intro and an inbound recruiter, none from a plain cold apply. 31 of the 36 postings they applied to that showed a count had 100+ applicants. Fenix never looks for a person at the company before they apply.

The hunt reads only page 1 of LinkedIn's past-24-hours and under-10-applicants searches, and the fresh pass skips the under-10 search, so the less crowded roles are the ones read least.

### Scope

In:
1. **Warm-route check per job.** Find, for one job: 1st-degree connections at the company; 2nd-degree contacts and the connection who links him; people who overlapped with him at his past companies (from his career record); the hiring team named on the LinkedIn posting; and people at the company he has emailed before (Gmail search by company domain).
2. **Drafts he sends himself.** Per contact, one of: a LinkedIn message (1st-degree), a connection-request note of at most 200 characters (uses one of a free account's 3 personalized notes a month), or an email created as a Gmail draft in his sign-off format (`data/<p>/memory/feedback-email-drafts.md`). Each draft names the recipient and has a Copy button.
3. **Stored on the job.** Contacts, drafts and a log of what was sent and who replied, in a new field on the job record, shown on a new "Warm route" tab on the job page with a "Mark sent" control (and "Replied").
4. **When it runs.** As its own skill, for one job or a batch ("find warm routes for my CV-ready jobs"), and as the first step of the apply skill for a job not yet checked.
5. **Order of steps.** Someone he knows at the company: send the referral ask first; apply after they reply or after 2 business days. Nobody he knows: apply now and send the hiring-team note the same day.
6. **Deeper hunt.** The past-24-hours and under-10-applicants passes keep paging while a page is full (25 cards), up to 4 pages. The under-10 pass covers the past week (`f_EA=true&f_TPR=r604800`) and also runs in the fresh pass. The fresh pass's opened-postings bound goes from 30 to 50. The end-of-run report counts postings with 100+ applicants and under-10 postings.

Out:
- Claude never sends a message, connection request or email, and never clicks Connect or Message.
- No guessed email addresses: only addresses from his Gmail history or published by the company or person.
- No follow-up reminders (a later step).
- No warm-route check inside the hunt: it would spend the LinkedIn search limit on jobs he won't apply to.

### Success criteria

- `pnpm check:store` passes with the new job field; `pnpm exec tsc --noEmit` and `pnpm lint` pass.
- A batch run on 3 real CV-ready jobs stores contacts and drafts on each; the job page's Warm route tab shows them with working Copy buttons.
- "Mark sent" and "Replied" record a log entry that survives a reload.
- An email draft appears in Gmail with "Best, <first name>" and their signature block as HTML.
- Every run uses at most 10 filtered LinkedIn people searches and reports how many it used.
- A fresh pass's report shows the under-10 pass with the number of pages read, and the counts of 100+ and under-10 postings.

### Approach

A new skill (`fenix-warm-route`) does the finding and drafting in the person's signed-in Chrome and Gmail, and writes through a new job API route. A small `outreach` field on the job record (contacts, drafts, log, checked-at) is validated by zod in `lib/store`. The job page gets a Warm route tab. The apply skill runs the check first when `outreach` is missing; the hunt skill gets the depth changes.

Judgment calls made for the owner:
1. The skill reads whether the account has Premium at run time and picks the channel from that (free: message 1st-degree, at most 3 noted connection requests a month, email where known).
2. At most 10 filtered people searches per run; browsing his own connections and reading postings don't count toward LinkedIn's limit.
3. A posting with 100+ applicants, no warm route and fit under 85 is flagged "long shot" on the job; never skipped automatically.
4. A referral that arrives after he applied: don't withdraw and reapply; the contact asks their recruiter to credit the referral (Ashby allows it when the company's settings permit).

Rejected:
- Warm-route check inside the hunt: burns the people-search limit on jobs he won't apply to.
- Contacts kept in the free-text `notes`: can't track who was contacted, so the same person could be messaged twice.

### Open questions (for the plan)

- Whether LinkedIn job pages show "N connections work here"; no 2026 source found. Check signed in.
- Whether `f_EA=true` pages with `start=`; untested. One report says LinkedIn is retiring the date filter in its AI search, so the depth change may need adjusting.
- Whether messaging the hiring team from a posting needs Premium on his account.

### External verification (2026-11-20)

- Free people search has Connections, Current company and Past company filters: **SOUND** (LinkedIn help a525054). About 250 results per search.
- Monthly commercial-use limit on filtered people searches: **SOUND WITH CAVEAT**: unpublished, resets monthly; name search, own connections and job search don't count; Premium Career may not lift it.
- Personalized connection notes: **SOUND WITH CAVEAT**: free accounts get 3 a month (cut from 5 in late 2025); assume 200 characters for everyone.
- "Meet the hiring team" on postings: **SOUND WITH CAVEAT**: not on every posting; messaging may need Premium (unconfirmed).
- "X connections work here" on postings: **UNSUPPORTED**.
- `f_EA=true` paging and combining with `f_TPR`: **SOUND WITH CAVEAT**: works, paging untested; under 24h is treated as 24h.
- Referral before applying: **SOUND WITH CAVEAT**: a rule of thumb; Ashby accepts a later referral only if the company allows it and keeps the original source.

### Research notes

- Ashby referrals report (2025): https://www.ashbyhq.com/talent-trends-report/reports/referrals
- Greenhouse, AI-flooded applications (2026-11-19): https://www.greenhouse.com/newsroom/nine-in-ten-employers-believe-theyve-turned-away-real-candidates-as-ai-floods-job-applications
- LinkedIn people search filters: https://www.linkedin.com/help/linkedin/answer/a525054
- LinkedIn hiring team: https://www.linkedin.com/help/linkedin/answer/a767235
- Connection note limits: https://www.lemlist.com/blog/linkedin-connection-limit
- Ashby referrals after applying: https://docs.ashbyhq.com/referrals-and-referral-links

## Plan

Open questions from the spec, decided here:
- **"N connections work here" on postings:** not relied on. The people search filtered by company answers the same question. Task 7 records what the posting page shows in `docs/learnings/linkedin.md`.
- **`f_EA=true` paging:** task 10 opens `start=25` on one live query before the skill text changes. If page 2 repeats page 1 or is empty while page 1 was full, the under-10 pass stays at page 1 and Status says so.
- **Hiring-team messaging on a free account:** the skill reads Premium at run time. On a free account, a hiring-team contact who isn't 1st-degree gets a connection note (≤ 200 characters) or an email, never an InMail draft.

### File map

| path | responsibility | new/modified |
|---|---|---|
| `lib/store/schemas.ts` | `outreachSchema` and `outreach` on `jobSchema` | modified |
| `lib/jobs/outreach.ts` | pure helpers: ids, `addLogEvent`, `undoLogEvent`, `isLongShot`, `askFirst`, `askStatus` (business days), `notesSentThisMonth`, `searchesThisMonth`, `unbackedInDrafts` | new |
| `lib/store/jobs.ts` | `toJob` carries `outreach` to the page | modified |
| `lib/jobs/schema.ts` | `outreachPutSchema`, `outreachEventSchema` | modified |
| `lib/jobs/repo.ts` | `saveOutreach`, `logOutreachEvent`, `companyOutreach` (contacts and log from the same company's other jobs), `outreachLedger` (month totals across jobs) | modified |
| `app/api/p/[profile]/jobs/[id]/outreach/route.ts` | GET (outreach + `askStatus` + same-company history + month ledger), PUT (skill), POST/DELETE (UI log and undo) | new |
| `lib/jobs/tabs.ts` | a `warm-route` tab, offered when the job has `outreach` | modified |
| `components/outreach-panel.tsx` | contacts, drafts with Copy, Mark sent / Replied / Undo | new |
| `app/p/[profile]/jobs/[id]/page.tsx` | renders the tab; the Long shot line on Overview | modified |
| `lib/store/validate.ts` | backstop: unbacked numbers in unsent drafts block `check:data` | modified |
| `scripts/check-jobs.ts`, `scripts/check-store.ts` | cases | modified |
| `.claude/skills/fenix-warm-route/SKILL.md` | the warm-route skill | new |
| `.claude/skills/fenix-apply/SKILL.md` | step 0: run the check when missing; honour "ask first" via `askStatus` | modified |
| `.claude/skills/fenix-hunt/SKILL.md` | deeper passes, fresh-pass bound 50, crowded/under-10 counts | modified |
| `docs/learnings/linkedin.md` | what posting pages, people search and the invite counter show, signed in | modified |
| `CLAUDE.md`, `docs/architecture.md` | name the field, route and skill | modified |

### Data shape (decided after review)

`outreach` on a job (`z.looseObject`; optional fields omitted, never written as `undefined`, because `writeJob`'s `dropUndefined` is shallow):
- `checkedAt` (ISO), `premium` (boolean or null; the account's state seen on that run).
- `searches`: `[{ at, count }]`, one entry appended per run that searched for this job. Kept across PUTs, so month totals survive re-runs.
- `contacts` (≤ 20): `id`, `name`, `title?`, `linkedinUrl?`, `email?`, `relation` (`first_degree` | `second_degree` | `past_colleague` | `hiring_team` | `email_history`), `via?`, `evidence`.
- `drafts` (≤ 10): `id`, `contactId`, `channel` (`linkedin_message` | `linkedin_connect` | `email`), `subject?`, `text`, `gmailDraftId?`. A `linkedin_connect` text is ≤ 200 characters.
- `log`: `[{ id, draftId, event: "sent" | "replied", at, to, channel, text }]`. **Each entry holds a snapshot** of the recipient, channel and text, so a PUT may replace drafts freely and the log never points at something missing.

Derived, not stored: the plan ("ask first" when any contact is `first_degree` or `past_colleague`, else "apply now"), long shot, `askStatus`.

### Tasks

**1. Schema and log helpers.** Add `outreachSchema` to `lib/store/schemas.ts` and `outreach: outreachSchema.nullish()` to `jobSchema`. Add helpers to `lib/jobs/outreach.ts`:
- `contactId(c)`: `li:<path of linkedinUrl>` when there is a URL, else `mail:<lowercased email>`, else `name:<lowercased name>|<lowercased title>`. Deterministic, so a retried PUT gives the same file.
- `draftId(contactId, channel)`.
- `addLogEvent(o, draft, event, at)`: snapshots the draft. A second identical `sent` for the same draft id is a no-op. `replied` needs an earlier `sent` for that draft id.
- `undoLogEvent(o, logId)`: removes one entry. A `sent` with a later `replied` can't be undone until the `replied` is.
- `isLongShot(job)`: `outreach.checkedAt` set, zero contacts, `applicants ≥ 100`, fit `< 85`. An unchecked job is never a long shot.
- `askFirst(o)`.

Reuse: none; grepped `outreach|referr|contact` in `lib/`, only `profile.contact`. Non-ASCII names are kept as written and only lowercased in ids.
Files: `lib/store/schemas.ts`, `lib/jobs/outreach.ts`, `scripts/check-jobs.ts`.
Verification: `pnpm check:jobs` with literal cases:
- a 201-character connect note fails to parse;
- a second `sent` adds nothing;
- `replied` before `sent` is refused;
- undoing a `sent` that has a `replied` is refused;
- `isLongShot` is true at applicants 100, fit 84, checked with no contacts; false at fit 85; false when unchecked;
- `contactId({name:"José Núñez", title:"VP Product"})` is `name:josé núñez|vp product`.

Commit.

**2. Month counters and the business-day wait.**
- `searchesThisMonth(jobs, now)` sums `searches[].count` whose `at` falls in `now`'s calendar month (UTC).
- `notesSentThisMonth(jobs, now)` counts `sent` log entries with channel `linkedin_connect` in the month. LinkedIn's own counter, when the skill can read it, overrides this (task 7); this is the fallback.
- `askStatus(o, now)` gives `{ askFirst, sentAt, replied, waitOver }`, where `waitOver` is true once 2 business days (Mon–Fri, no holiday list) have passed since the first `sent` to a `first_degree` or `past_colleague` contact.

Files: `lib/jobs/outreach.ts`, `scripts/check-jobs.ts`.
Verification: `pnpm check:jobs`:
- sent Fri 2026-11-20T15:00Z, now Mon 2026-11-23T15:00Z → `waitOver` false; now Tue 2026-11-24T15:00Z → true;
- searches of 3 on 2026-10-31 and 4 on 2026-11-02 → 4 for November.

Commit.

**3. Store round-trip and the page's job view.**
- `toJob` (`lib/store/jobs.ts:80–130`) is an explicit field list without `outreach`. Add `outreach` to it and to the job type.
- `scripts/check-store.ts` (temp dir `.scratch/check-store`, seeded through `seedProfile`): write a job with a full `outreach`, read it back equal; a job without it still parses; `upsertJob` on the same source and id leaves `outreach` unchanged.

Files: `lib/store/jobs.ts`, `lib/jobs/types.ts` if the type lives there, `scripts/check-store.ts`.
Verification: `pnpm check:store`; `pnpm check:data` on real data passes. Commit.

**4. Outreach API.**
- `saveOutreach(profile, id, input, now)` under `withProfileLock`:
  1. Runs `unbackedInDrafts` (`numberTokens` against `sourceNumbers`; with no career record, every number is unbacked). Any hit → 422 `{ unbacked: [tokens] }`, and nothing is written.
  2. Replaces `contacts`, `drafts`, `premium` and `checkedAt`; appends `{ at: now, count: searchesUsed }` to `searches` when `searchesUsed > 0`; keeps `log`.
  3. Commits "warm route for <Company> - <Title>".
- `logOutreachEvent` and `undoOutreachEvent`, both locked.
- `companyOutreach(profile, company, exceptId)` uses `jobsAtCompany` (`lib/jobs/repo.ts:93`) and returns the other jobs' contacts and log.
- `outreachLedger(profile, now)` gives `{ searchesThisMonth, notesSentThisMonth }`.
- The route:
  - `GET` → `{ outreach, askStatus, sameCompany, ledger }`;
  - `PUT` → `{ ok }`, 422 or 400;
  - `POST { draftId, event }` → `{ logged }`, 404 for an unknown draft, 409 for `replied` before `sent`;
  - `DELETE { logId }` → `{ removed }`, 409 when a `replied` depends on it.

Writes: a retried PUT gives the same file. A double-clicked Mark sent is deduped. A skill PUT racing a UI POST is serialised by the lock, and the log is never replaced by a PUT.
Files: `lib/jobs/schema.ts`, `lib/jobs/repo.ts`, the route.
Verification: one curl script, `.scratch/outreach-api.sh`, against `pnpm dev` on 3007 (if it isn't up, ask the owner; don't start it). It uses a scratch profile (`pnpm fenix create-profile --scratch`) with one LinkedIn job POSTed through `/api/p/<p>/jobs`, and asserts in order:
- PUT then GET shape;
- a draft containing "47%" → 422;
- POST `sent` twice → `logged` true then false;
- PUT again without that draft → the log still holds its snapshot;
- `replied` on a draft never sent → 409;
- DELETE the `sent` → removed.

The script prints PASS/FAIL per line. Then `pnpm fenix remove-scratch <p>`. Commit.

**5. Warm route tab, Long shot line.**
- `jobTabs` takes `outreach: boolean` and offers `warm-route` (label "Warm route") after Overview. Update the existing tab cases in `check-jobs.ts` (lines 294–302).
- The job page reads `job.outreach` and passes it to a server-rendered list of contacts grouped by relation (name, title, via, LinkedIn link) and the plan line ("Ask first: apply after a reply or 2 business days" / "Apply now, then send the hiring-team note").
- Overview shows "Long shot: 100+ applicants, nobody found, fit under 85" when `isLongShot` holds; a checked job with no contacts shows "Checked <date>: nobody found".

Files: `lib/jobs/tabs.ts`, `app/p/[profile]/jobs/[id]/page.tsx`, `scripts/check-jobs.ts`.
Verification: `pnpm check:jobs`. The new cases: the tab is offered only with outreach, and `pickTab("warm-route", [overview])` gives overview. Commit.

**6. Draft panel with Copy, Mark sent, Replied, Undo.** `components/outreach-panel.tsx` (client):
- Each draft shows channel and recipient, the text and `CopyButton`.
- Mark sent → POST, then `router.refresh()`, the pattern of `job-stage-select.tsx`.
- After sent, the button reads "Sent <date>" with Replied and Undo next to it.
- An email draft shows "In your Gmail drafts" when `gmailDraftId` is set.
- Same-company history from GET shows as "Already asked for <other role> on <date>".

Files: the component, the job page.
Verification: manual, in Claude in Chrome, on the scratch job's `?tab=warm-route`. Check that:
- Copy fills the clipboard;
- Mark sent survives a reload;
- Undo removes it;
- at phone width there is no sideways scroll.

Commit.

**7. The warm-route skill: finding people and LinkedIn drafts.** `.claude/skills/fenix-warm-route/SKILL.md`:
- **Who and what:** one profile; one job, or a batch: CV-ready jobs plus shortlisted jobs with fit ≥ `strongMatchFit`, without `outreach`. Crowded ones (100+) first, then the freshest.
- **Hard rules:**
  - never click Connect, Message, Send, Follow or InMail;
  - never guess an address;
  - signed-in name equals `fullName`;
  - one tab, human pace;
  - stop on the commercial-use-limit notice or "unusual activity" and report it.
- **Search budget:**
  - ≤ 10 filtered people searches per run.
  - Before starting, GET any job's outreach route for `ledger.searchesThisMonth`. At 80 or more, run page reads and Gmail only, and say so. 80 sits under the user-reported 250–350, because the limit is unpublished.
  - The report shows the run's searches and the month total.
- **Premium:** read once per run from the nav or own profile; `true`, `false`, or `null` if unclear (treated as free).
- **Noted invites:** when LinkedIn's invite dialog or the invitation manager states the remaining personalized notes, use that number; otherwise `3 − ledger.notesSentThisMonth`. At 0, no `linkedin_connect` drafts.
- **Per job, cheapest first:**
  - a. the GET's `sameCompany`: a contact already asked for another role gets a follow-up draft naming both roles, never a fresh ask;
  - b. the LinkedIn posting's "Meet the hiring team" block (a page read);
  - c. one people search `network=["F","S"]` + `currentCompany`, read for degree and mutual connection;
  - d. if c found nobody, one search with `currentCompany` + the person's past companies from `career.yaml`;
  - e. only if nobody with a product title has turned up, one keyword search for the "Reports to" title.

  That's ≤ 3 searches a job, first result page only. Store the profile URL exactly as LinkedIn gives it.

  If the URL parameters are ignored, set the filters by clicking and record the working address in `docs/learnings/linkedin.md`.
- **Drafts:** ≤ 3 a job.
  - An ask-first job gets a referral ask to the best `first_degree` or `past_colleague` contact.
  - An apply-now job gets a note to the hiring-team person: a LinkedIn message if 1st-degree, else a ≤ 200-character connect note if invites remain.
  - Follow `cv-rules.md`: short, plain, numbers only from the record (the PUT refuses others).
- **Save:** PUT; on 422, reword the named numbers and PUT again.
- **Report:** per job, the contacts, the plan and the drafts; searches (run and month); invites left; long shots.

Files: the skill, `docs/learnings/linkedin.md`.
Verification: run on 3 real CV-ready jobs for the owner (the 3 most crowded unless they pick). Each job file gains `outreach`, the Warm route tab shows it, and the report's search count is ≤ 10. Nothing is sent. Commit.

**8. The warm-route skill: email drafts.** A section in the same skill:
- Step b′: Gmail `search_threads` for the company's domain (from `companyUrl`, or the posting's site) finds `email_history` contacts.
- When the chosen recipient has a known address and isn't reachable by a LinkedIn message, create the email with Gmail `create_draft`, using `htmlBody` and the sign-off from `feedback-email-drafts.md`, and store `gmailDraftId`.

Files: the skill.
Verification: on one of task 7's jobs with a known address (or a scratch job with the owner's own address as recipient), the Gmail draft exists, ends "Best," / "<first name>" with the signature's LinkedIn link as a real `<a>`, and its id is on the draft. Commit.

**9. Apply skill hook.** Add to `fenix-apply`, between "Fenix is up" and "The job and its CV":
- No `outreach` → run the warm-route skill for this job.
- Then GET the route's `askStatus`:
  - `askFirst` and not sent → show the draft and stop;
  - sent and `!waitOver && !replied` → say so and ask whether to apply now anyway;
  - otherwise continue.
- After submit, remind him of any unsent apply-now draft.

The spec's ordering lives in skill text plus `askStatus`; the wait is computed in code, and the decision to wait is the person's.
Files: `.claude/skills/fenix-apply/SKILL.md`.
Verification: a dry run on one task-7 job up to the pre-check, showing the right branch. Commit.

**10. Deeper hunt.** First test paging live: one saved query with `f_EA=true&f_TPR=r604800&geoId=<home>`, then `&start=25`; write the result in `docs/learnings/linkedin.md`. Then edit `fenix-hunt/SKILL.md`:
- The past-24-hours and under-10 rows become "page 1, then further pages while the last page was full (25 cards), up to 4".
- The under-10 pass runs in the fresh pass too, with `f_TPR=r604800`.
- The fresh-pass opened-postings bound is 50.
- The report lists pages read per pass and the counts of saved postings with `applicants ≥ 100` and under 10.
- "CV drafting" gains one line: warm routes are the warm-route skill's job; the hunt searches no people.

If `f_EA` doesn't page, that row stays at page 1 and Status says why.
Files: the skill, `docs/learnings/linkedin.md`.
Verification: `pnpm check:hunt` passes now; the next fresh pass's report shows the under-10 pages and both counts (checked on the first real run). Commit.

**11. Docs.** In `CLAUDE.md`'s data model, jobs carry `outreach` (warm-route contacts, drafts, and a log of sends with snapshots), written through `/api/p/<person>/jobs/<id>/outreach`. Add the skill to `docs/architecture.md`. Backstop in `lib/store/validate.ts`'s job loop: unbacked numbers in unsent drafts block `check:data`.
Verification: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm check:store` (a fixture with an unbacked unsent draft blocks), then all checks green. Commit.

### Premises

- `lib/store/schemas.ts:110` — `jobSchema` is a `z.looseObject`; a new nullish field leaves old files valid. (Holds.)
- `lib/jobs/schema.ts:8` — `jobInputSchema` is a plain `z.object`; `upsertJob` never writes `outreach`. (Holds.)
- `lib/store/jobs.ts:80–130` — `toJob` lists fields explicitly and has no `outreach`; the page reads through it via `getJob`. (Holds; task 3 adds it.)
- `lib/store/files.ts:8` — `toYaml` uses `lineWidth: 0`, so long draft text isn't folded; `dropUndefined` is shallow. (Holds.)
- `lib/jobs/answers.ts:8–26` — the lock → find → mutate → write → commit pattern. (Holds.)
- `lib/jobs/repo.ts:93` — `jobsAtCompany(profile, company)` exists.
- `lib/store/validate.ts:190–206` — `sources` and `numberTokens` are in scope in the job loop; `sources` is null without a career record.
- `components/copy-button.tsx:5` — `CopyButton({ text, label })`, a client component.
- `scripts/check-store.ts:7–8, 143–157` — the temp data dir and `seedProfile` fixture.
- `scripts/fenix.ts:34, 60` — `create-profile --scratch` and `remove-scratch`.
- The Gmail MCP's `create_draft` takes `htmlBody`. (Unverified in code; used 2026-11-18 per memory.)

### Risks / unknowns

- **People-search URL parameters** are recalled, not tested. We'll find out at task 7; the fallback is clicking the filters and recording what works.
- **The commercial-use limit** is unpublished. Mitigations: ≤ 10 per run, a month ledger with a stop at 80, and stopping on the notice.
- **Two ids for one person:** search results may give `/in/ACoAA…` while a profile page gives the vanity URL. The skill stores what search gives and never mixes the two; a duplicate costs a visible double entry, not a double message, because same-company history is shown first.
- **Premium detection** may have no stable marker. It falls back to `null`, treated as free.
- **Date-filter retirement:** if `f_TPR` is ignored, those passes return relevance order. Task 10 records it.
- **Business days** ignore holidays. Accepted; the person decides whether to wait.

### Not yet specified

- Follow-up reminders for sent asks with no reply (out of scope per the spec). The log's snapshots and dates hold what they need.

### Out of scope

- Sending, connecting or messaging from Fenix or Claude (spec).
- Guessed email addresses (spec).
- A warm-route step inside the hunt (spec).
- A warm-route badge on job cards: not in the success criteria.
- A separate per-company contacts file: same-company history is read across jobs instead (see the review verdict).

### Robustness review (2026-11-20)

- Reconstruction smell: **PATCHWORK → fixed.** The log carries snapshots; the plan is derived, not stored; month counters live in one helper.
- Bolt-on vs best practice: **PATCHWORK → fixed.** The keep-logged-drafts merge is gone (snapshots instead); the number rule is enforced at PUT with `validate.ts` as backstop; long shot needs a completed check; Mark sent has Undo.
- Mismatched profiles: **PATCHWORK → fixed.** People searches have their own month ledger and stop at 80; page reads and Gmail are unbounded by it.
- Altitude: **named.** Contacts stay per job, with same-company history read across jobs, rather than a per-company file. Smaller diff; the double-ask risk is covered because the skill and the panel show earlier asks at the same company. The 2-business-day wait ignores holidays.
- Premises: all hold except `toJob` lacking `outreach`, now task 3. Gmail `htmlBody` is unverified in code.

### Research notes

- LinkedIn people search filters: https://www.linkedin.com/help/linkedin/answer/a525054
- Commercial-use limit: https://phantombuster.com/blog/social-selling/linkedin-commercial-use-limit
- Connection note limits: https://www.lemlist.com/blog/linkedin-connection-limit
- LinkedIn job URL parameters (`f_EA`, `f_TPR`): https://iamdheeraj0211.github.io/earlyapply/linkedin-job-search-url-parameters.html
- Ashby referrals after applying: https://docs.ashbyhq.com/referrals-and-referral-links

## Status

- in-progress: task 1
- done: task 1: check:jobs 109/109 (13 outreach cases), tsc clean, 3f87e37
- done: task 2: same commit (helpers share the file): business-day wait Fri→Tue and month counters tested, 3f87e37
- in-progress: task 3
- done: task 3: check:store 23/23 (round-trip, upsert keeps outreach), check:data green, tsc clean, 4302fce
- in-progress: task 4
- done: task 4: .scratch/outreach-api.py 17/17 against the dev server (scratch profile outreach-test), tsc clean, 4e9546e. Amended: companyOutreach and outreachLedger are one function, outreachView, since GET needs both from one read; profileSources added to lib/store/claims.ts so the PUT and unbackedInCv share one loader; the test script is Python (.scratch/outreach-api.py), not bash.
- in-progress: task 5
- done: task 5: check:jobs 111/111 (tab offered only with outreach; warm-route falls back to overview), tsc and lint clean; rendered page on the scratch profile shows the plan line, contacts by relation, Long shot with no contacts, Nobody found, c9a8f74
- done: task 6: same commit (the panel renders the tab's content, so 5 and 6 landed together): Mark sent, Replied, Undo, 36/200 counter and the Sent earlier copy rendered; clipboard, reload and phone-width checks are in the Step 5 browser pass, c9a8f74
- in-progress: task 7
- in-progress: task 9 (apply hook written; branch check waits for task 7's live data)
- done: task 11 (ahead of 8–10): check:store 24/24 (unsent unbacked draft blocks, sent one is a warning), check:jobs 111/111, tsc, lint, check:data green, ef2fc1d. Amended: unbackedInDrafts moved from lib/jobs/outreach.ts to lib/store/claims.ts so validate.ts (lib/store) doesn't import from lib/jobs.
- done: task 7: live run on SimplePractice, PointClickCare, OpenAI (all PUT ok; 7 people searches, ledger 7; premium true; Warm route tab shows the plan for each; check:data green); the run fixed the skill (company id from page source, product-keyword search, former employees as first_degree, noreply senders) and the learnings, f0ba657. Amended: a link's digits no longer count under the number rule (claims.ts strips URLs) instead of the skill dropping links; the SimplePractice ask was reworded per cv-rules ('measured bets'). PointClickCare's posting was closed: flagged with postingClosedAt.
- done: task 9: GET askStatus gives 'stop, send the ask' for SimplePractice and OpenAI and 'continue' for PointClickCare, matching the tab's plan line, f0ba657
- in-progress: task 8
- done: task 8: a Gmail draft in the skill's format (to their own address) has 'Best, / <first name>' and the signature; its id on the scratch job shows 'In your Gmail drafts' and the subject on the tab. Finding: Gmail rewrites the signature's LinkedIn href to a google.com/url redirect even for an htmlBody-only draft (checked in the compose window); the email-draft memory said HTML avoids it, now corrected. Both test drafts deleted. No code change.
- in-progress: task 10
- done: task 10: live test, under-10 search (past week, Canada) page 2 gave 25 new cards with filters kept; hunt skill edited; check:hunt 152/152, 76d144c. The fresh-pass report check happens on the next real run.
- ui pass: Playwright (.scratch/warm-ui.mjs) on the scratch job, 8/8: Copy fills the clipboard, Mark sent survives a reload, plan line follows (asked → replied), Undo back to Mark sent, no sideways scroll at 375px, tab marked current
- review: 6 findings; 5 fixed (3358506): search ledger keyed by checkedAt (a retry counted twice), sources read inside the lock with a 500 on a failed read, emails and trailing punctuation skipped by the number check, outreachView only on the Warm route tab, a 404 mark refreshes the panel. 1 no change: askStatus already counts only sends to 1st-degree and past-colleague contacts, and an undone send leaves the log. Re-verified: outreach-api.py 18/18, warm-ui.mjs 8/8 twice, check:jobs 111/111, check:store 24/24, tsc, lint.
- final: 3358506, 11/11 tasks done. Scratch profile outreach-test removed. Left for the first real runs: the fresh pass's report lines (task 10) and an email draft to a real contact (task 8 was checked with a test draft to their own address).
