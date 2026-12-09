---
name: fenix-warm-route
description: Use when someone wants to find people they know at a company before applying, get a referral or reach the hiring manager for a job in their Fenix pipeline, or asks for warm routes for their CV-ready jobs (or runs /fenix-warm-route). Finds 1st- and 2nd-degree LinkedIn connections, past colleagues and the hiring team at the job's company, plus people they've emailed there, and drafts short LinkedIn messages, connection notes and Gmail drafts for them to send. Never sends, connects or messages.
---

# Warm route (a job → people at the company → drafts the person sends)

**Announce at start:** "I'm using the fenix-warm-route skill to find warm routes for <person>."

Referred candidates reach an interview about 40% of the time; cold applicants about 3% (Ashby, 38M applications). This skill finds who the person can ask, and writes the asks. The person sends everything.

## Who and what

- One Fenix profile, `<p>`. With one profile it's that one; otherwise the one the request names, or ask.
- One job (`/p/<p>/jobs/<id>`), or a batch: jobs in CV ready, plus Shortlisted jobs with fit ≥ `settings.strongMatchFit`, that have no `outreach` yet (`GET /api/p/<p>/jobs` lists them). Order the batch with crowded postings first (`applicants` ≥ 100), then the freshest.
- Read first: `data/<p>/profile.yaml` (`fullName`), `data/<p>/career.yaml` (company names, for past colleagues), `data/<p>/memory/MEMORY.md` and the memories it points to, especially `cv-rules.md` and the email-draft format.

## Hard rules

- **Never click Connect, Message, Send, Follow, InMail or any button that reaches another person.** Read pages only. Never send an email: Gmail drafts only.
- **Never guess an email address.** Use only addresses from the person's Gmail history or published by the company or the contact.
- **Right person:** before LinkedIn, open `https://www.linkedin.com/feed/` and read the signed-in name. If it isn't `fullName`, stop and say who is signed in.
- **People-search budget.** A *filtered people search* (any `linkedin.com/search/results/people/` page, and a company's People tab) counts toward LinkedIn's hidden monthly limit. Page reads (postings, profiles you open from a result, your own connections list) and Gmail don't.
  - At most **10** filtered people searches per run, and at most 3 per job.
  - Before starting, `GET /api/p/<p>/jobs/<any id>/outreach` and read `ledger.searchesThisMonth`. At **80** or more, skip people searches this run (do page reads and Gmail only) and say so.
  - Stop at once on LinkedIn's commercial-use-limit notice, a captcha or an "unusual activity" page, and report it. Don't retry.
- One tab, human pace, no parallel page loads.
- **Numbers:** a draft may only use numbers already in the career record or a story. The save refuses others (422 lists them); reword and save again.

## Steps

1. **Fenix is up:** `curl -s -o /dev/null -w '%{http_code}' localhost:3007/p/<p>/jobs` → `200`. If not, ask the person to start it.
2. **Browser:** load the Claude in Chrome tools in one ToolSearch call (`tabs_context_mcp, tabs_create_mcp, navigate, get_page_text, find, read_page, javascript_tool, tabs_close_mcp`), call `tabs_context_mcp`, open a new tab, and do the right-person check.
3. **Premium, once per run:** on the feed or the person's own profile, look for the Premium mark in the top bar or next to their name. Record `premium: true` or `false`; `null` if you can't tell, which counts as free.
4. **Noted invites left this month:** a free account gets 3 connection requests with a note a month. If LinkedIn shows how many remain (it may, when a note is added in the invite dialog; don't open that dialog just to check), use that. Otherwise use `3 − ledger.notesSentThisMonth`. Premium: no cap. At 0, write no `linkedin_connect` drafts.
5. **Per job**, cheapest first. Stop searching a job once you have one strong route (a 1st-degree or past colleague in or near product, or the named hiring manager).
   1. **Earlier asks:** `GET …/outreach` gives `sameCompany`: the person's contacts and sends for other roles at this company. Someone already messaged is not messaged again for another role; the other roles come up on the call.
   2. **The posting** (a LinkedIn job): open it and read the "Meet the hiring team" block, if there is one: name, title, profile link, degree. Note any line about connections or alumni who work there.
   3. **Gmail:** `search_threads` with `from:@<domain> OR to:@<domain>`. Take the domain from `companyUrl` or the company's site, not from an ATS host (greenhouse.io, ashbyhq.com, lever.co). Each person (not a `noreply@` or ATS address) who wrote back is an `email_history` contact, with their address.
   4. **People search 1** (counts): people at the company who are 1st or 2nd degree:
      `https://www.linkedin.com/search/results/people/?network=%5B%22F%22%2C%22S%22%5D&currentCompany=%5B%22<company id>%22%5D`
      The company id is in the company page's source (see `docs/learnings/linkedin.md`, which also keeps the ids already found). Read the first page of results: name, title, degree, and for 2nd degree the mutual connection ("X is a mutual connection").
   5. **People search 2** (counts; only if search 1 found nobody): add `&pastCompany=%5B%22<id>%22%2C…%5D` with the ids of the person's own past companies from `career.yaml` (look each id up once; keep them in `docs/learnings/linkedin.md`). A hit is a `past_colleague` when the dates overlap with the person's own dates there; otherwise it's just a `second_degree` or `first_degree` contact.
   6. **People search 3** (counts; only if no one with a product title has turned up): `keywords=<the "Reports to" title from the job's summary>` with `currentCompany`, to name the likely hiring manager as `hiring_team`.

   If a company search shows only marketing or sales people, search 3 may also be run with a product keyword (it found a 1st-degree Head of Product that search 1 missed).

   If LinkedIn ignores a URL parameter, set that filter by clicking in the results page, then record the address that worked in `docs/learnings/linkedin.md`.
6. **Contacts:** at most 20 a job; keep the best few, not every 2nd-degree name. Each gets:
   - `id`: `li:<the profile URL's path, lowercased, no trailing slash>`, else `x:<the X profile's path, lowercased>`, else `mail:<lowercased address>`, else `name:<lowercased name>|<lowercased title>`. Store the profile URL exactly as LinkedIn gave it.
   - `name`, `title`, `linkedinUrl`, `xUrl` or `email`, `relation` (`first_degree`, `second_degree`, `past_colleague`, `hiring_team`, `email_history`), `via` (the mutual connection), `evidence` (where you saw them, e.g. "people search, 1st degree" or "Meet the hiring team on the posting").
   - A 1st-degree person who used to work at the company (not found by `currentCompany`) is still `first_degree`; name the company in `title` and say so in `evidence`.
7. **The plan follows from the contacts** (Fenix works it out; don't store it):
   - Someone the person knows (`first_degree` or `past_colleague`): **ask first.** Draft a short message asking the best one for a call: in or near product, then the most senior, then the most recent overlap. The person applies after they reply, or after 2 business days.
   - Nobody the person knows: **apply now**, and draft one note to the hiring-team person to send the same day.
8. **Drafts:** at most 3 a job. `id` is `<contact id>#<channel>`, `contactId` is the contact's id, the message goes in `text` (plus `subject` and `gmailDraftId` for email).
   - Already applied: a first-degree message says so ("I applied for <role>") and still asks for the call; a connection note to a stranger carries no ask.
   - `linkedin_message`: to a 1st-degree contact. 40–60 words, short enough to read in a LinkedIn chat window: a line that recalls how they know each other (read the message thread first), who the person is in a few words, **one** role title, and **one** ask: a quick call about the team and what it's looking for ("Would you be up for a quick call about the team and what they're looking for?"). A referral comes out of the call; don't ask for it in the first message. When several roles at the company fit, name the best one only and save the draft on that job.
   - `linkedin_connect`: to someone not connected, only while noted invites remain. **At most 200 characters** (Fenix refuses longer). The role and one reason; no ask for a referral from a stranger. **The reason is about their company** (what they're building and why the person wants to be part of it), never a result from another employer: a note to a stranger that leads with "at <other company> I did X" reads like pitching Goldman's CEO on how you crushed it at JP Morgan.
   - `email`: only to a known address. Subject names the role. Create it in Gmail with `create_draft` using `htmlBody`, ending with the sign-off from the person's email-draft memory, and store the returned id as `gmailDraftId`. Never send it.
   - Plain, specific, no flattery, no "I hope this finds you well". Follow `cv-rules.md` (titles, money in USD, the claims it rules out). Avoid number words like "two" and "three" unless the record backs them; the number rule counts them.
9. **Save:** `PUT /api/p/<p>/jobs/<id>/outreach` with
   `{ "checkedAt": "<now ISO>", "premium": true|false|null, "searchesUsed": <filtered people searches run for this job>, "contacts": [...], "drafts": [...] }`.
   A job checked with nobody found is saved too, with empty `contacts` and `drafts`, so it isn't checked again and can show as a long shot. A retry rewrites the same contacts and drafts; the person's sent marks are kept.
   - 422 `unbacked`: reword those numbers out of the drafts and PUT again.
   - 400: fix what `detail` names (often a connection note over 200 characters or a draft naming a contact that isn't in `contacts`).
10. **Check:** `pnpm check:data` (unsent drafts with an unbacked number block it).

## A message the person wrote and sent

When the person says they sent a message the skill didn't draft (an X DM, their own LinkedIn message or email), log it with
`POST /api/p/<p>/jobs/<id>/outreach` and `{ "sent": { "name", "title"?, "linkedinUrl"?, "xUrl"?, "email"?, "relation", "channel": "x_message"|"linkedin_message"|"linkedin_connect"|"email", "text": "<exactly what went out>", "at": "<send time ISO>" } }`.
It goes in the log only (no contact, no number check), works on a job with no warm route yet, and a retry with the same `at` adds nothing. The tab shows it under Sent earlier, where the person marks a reply. Claude still never sends.

## Report

Short, per job: company and role, applicants, who was found (by relation), the plan (ask first / apply now / nobody found), the drafts and where they are (the job's Warm route tab at `localhost:3007/p/<p>/jobs/<id>?tab=warm-route`; email drafts in Gmail). Then:
- filtered people searches this run, and the month's total;
- noted invites left this month;
- long shots (100+ applicants, nobody found, fit under 85): say they're unlikely to land cold and let the person decide;
- anything LinkedIn showed differently from this file (update this file or `docs/learnings/linkedin.md`).
