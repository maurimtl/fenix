# LinkedIn

## Job search moved to `/jobs/search-results/` (Nov 2026)

`/jobs/search/` redirects to `/jobs/search-results/` and drops the `location`, `f_WT` (remote) and `f_E` (experience) parameters. Use the new page directly with `keywords`, `geoId` and `f_TPR`:

`https://www.linkedin.com/jobs/search-results/?keywords=<q>&geoId=<geo>&f_TPR=r604800`

- Without a `geoId`, the page reuses the last location searched. Canada is `101174742`.
- The remote filter doesn't stick, so on-site and hybrid roles appear. Read the work arrangement in every posting.
- Natural-language keywords work, but adding "Canada" to a US search is mostly ignored: it doesn't surface "US or Canada" postings. Search from the Canada location instead.

## Result cards have no job links

The job id is the 10-digit number inside each card's `componentkey` attribute (`div[role=button][componentkey]`). Wait about 4 seconds after navigating before reading them.

## Profile editors won't switch tabs with unsaved edits

On a company page or profile editor with several tabs, LinkedIn keeps you on the current tab until its edits are saved. Save each tab before moving to the next.

## Easy Apply: résumé upload has no file input until clicked

The dialog is a `<dialog open>` element; "Upload resume" creates its `input[type=file]` only on click and opens the OS picker. Before clicking, override `HTMLInputElement.prototype.click` so a file input appends itself to the dialog (with an `aria-label`) and returns without opening the picker; then `find` that label and use `file_upload` on it. The page shows "Resume uploaded successfully" and selects the new file.

## Easy Apply: typed text can drop characters

Typing a long message into the top-choice textarea with `computer type` lost letters ("workflws", "ira"). Set long text with `form_input` and read the value back. Ticking "Mark job as a top choice" makes a 20–400 character message required.

## Search page: no date sort, but paging, a 24-hour filter and an applicant filter work

Tested on `/jobs/search-results/` on 2026-11-13:
- `sortBy=DD` is dropped from the address and the cards stay in relevance order. There is no newest-first sort.
- `f_TPR=r86400` limits results to the past 24 hours (all 25 cards were under a day old).
- `start=25`, `start=50`, … page through results, 25 cards a page; the page shows "Page 1 / 2 / 3" controls.
- `f_EA=true` is the "Under 10 applicants" filter and stays in the address.
- Each card prints its age ("Posted 18 hours ago", "Posted 2 weeks ago", "Reposted 1 day ago"); some promoted cards print none.
- The age is not reliable for reposts: Pacvue's "Reposted 1 day ago" role was first published on its Greenhouse board five weeks earlier. The company board's date is the one to trust.

## Posts search takes the date filter and the sort in the address

`/search/results/content/?keywords=<q>&datePosted="past-24h"&sortBy="date_posted"` (the quotes are part of the values) lists posts newest first; the page reorders the parameters but keeps them (tested 2026-11-13). Six posts load before scrolling. A search for "hiring" plus "head of product" returned posts from 2 minutes to 2 hours old, and one in six was a real opening; the rest were people announcing their own new job, newsletters and recruiters' lists. Links in posts are `lnkd.in` short links that redirect to the company's posting.

Scrolling the results page did not load more than the first 6 to 12 posts, and the page's HTML carries no post address (no `urn:li:activity` ids), so a post can be identified by its author and opening words but not linked without opening its menu.

`javascript_tool` returns "[BLOCKED: Cookie/query string data]" when the result contains a full address with a query string, such as `location.href` on this page. Return the text, hosts or paths instead.

## Page scripts can't carry state between result pages

On the job-search pages (2026-11-13), `eval` is blocked by the content security policy, and `sessionStorage` and `window.name` both come back empty after each navigation, so a script can't keep a list of ids already seen from one page to the next. Paste the whole extraction script into every page and dedupe afterwards. Writing the rows into a `<pre>` and reading it with `get_page_text` avoids the 1,000-character limit on script output. LinkedIn did not add the saved salary filter (`f_SAL`) to any US search on this run.

## What a job posting's "About the job" is made of

Read on two live postings on 2026-11-15 (one with headings and lists, one mostly plain). The section is an `h2` with the exact text "About the job" followed by one `p` holding a `span`. Inside it:
- section titles are `strong` elements on their own line, with the line breaks inside the `strong`;
- paragraphs are separated by `br` elements, not by `p`;
- lists are real `ul` / `li` elements;
- links are `a` elements whose address is a LinkedIn redirect with the real address in its `url` parameter;
- a "…more" `button` sits at the end, and "Benefits found in job post" can follow inside the same container.

`.claude/skills/fenix-hunt/linkedin_posting.js` turns that into headings, bullets and paragraphs. On both postings its output had the same letters as the page's own text for the section. If LinkedIn changes these elements the script will return a posting with no headings; fall back to the plain-text slice in the hunt skill and save without `jdFormat`.

## The "More jobs" block at the bottom of a posting

Seen 2026-11-15 on a Canada listing (Autodesk, Senior Director, Product Management, AEC Data). After scrolling to the bottom, the posting page shows a "More jobs" heading inside `main` with five cards and a "See more jobs like this" link. Each card is an `a` whose address is `/jobs/search-results/` with `origin=JobSearchOrigin_JOB_DETAILS_SIMILAR_JOBS_CARD` and the similar job's id in `currentJobId`; its text has the title, company, location, pay when LinkedIn shows it, and "Posted N ago". The five were all remote in Canada, like the posting, and all five were roles the hunt had already found through its searches, so expect heavy overlap. `linkedin_similar.js` in the hunt skill reads the block. The block does not load until the page is scrolled down.

## Reading postings in bulk: job pages block `eval`, the search page doesn't

Seen 2026-11-15. A `/jobs/view/<id>/` page's content-security policy refuses `eval`, so a script stored in `sessionStorage` can't be reused there; each call has to carry the whole script. `/jobs/search-results/?currentJobId=<id>&keywords=product&geoId=<geo>` shows the same posting in its right-hand pane and allows `eval`, so `linkedin_posting.js` can be stored once and run per job. It needs `keywords` (without it the page shows the empty search screen). In that pane `main` also holds the result list, so the top card is the text between "Get job alerts for this search" and "About the job", not everything before "About the job". The "More jobs" block is only on `/jobs/view/`.

LinkedIn's content-security policy also blocks `fetch` to `127.0.0.1`, so posting text can't be sent from the page to a local receiver.

## Result cards: verified jobs repeat the title

On search-result cards (2026-11-15) a verified job's first two lines are the title twice, the first ending "(Verified job)" or "with verification". Drop the second line before reading company and location from lines 2 and 3, or the company lands in the location field.

## A posting's "apply by email" address can bounce

KYBER1's posting (2026-11-18) said to apply at jobs@kyber1.com; the email bounced because the address is a Google Group closed to outside senders. When a listing has both an email and Easy Apply, prefer Easy Apply. If email is the only way, check the inbox a minute after sending: a bounce comes from mailer-daemon almost at once.

## Posts search: results are `[role=listitem]` elements (2026-11-18)

On `/search/results/content/` each post is a `[role=listitem]` (6 to 12 after scrolling five times); `innerText` starts "Feed post | <author> | ... | <age> • | Follow | <text>". A company-job card embedded in a post prints its title, company, place and "View job", and its `a[href*="/jobs/view/"]` gives the job id. Keeping the parsed posts in `window` between `javascript_tool` calls works on the same page (it is only lost on navigation). Recruiter and job-board accounts ("We're #hiring a new …" bot posts, "New York Jobs") are most of the hits.

## Similar jobs: tool output cuts at about 1,000 characters (2026-11-18)

`linkedin_similar.js` can print 12 rows of about 100 characters, and `javascript_tool` cuts the answer. Print `id|title(34)|company(14)|place(14)|age` instead. The block follows the posting's country: a Canada posting (HouseSigma, Cohere) returned Canada remote roles, a US posting returned US remote roles.

## Posts search stops at 3 posts a query (2026-11-19)

On `/search/results/content/` with `datePosted="past-24h"` and `sortBy="date_posted"`, each of the five hiring queries showed only 3 posts, and scrolling loaded no more (15 judged in all, against about 30 a query on 2026-11-13). Try `past-week` or dropping the sort when a past-24h query returns 3.

## Search-results pages kept `sessionStorage` and allowed `eval` (2026-11-20)

Unlike 2026-11-13, a card parser stored in `sessionStorage` survived every navigation between `/jobs/search-results/` pages and ran with `eval(sessionStorage.x)`, so one store of all cards (746 across 40 pages) could be built across queries and dumped once into a `<pre>` for `get_page_text`. Posts search (`/search/results/content/`) allowed the same. Check with a one-line test before relying on it; fall back to pasting the script per page.

## Warm-route people search (tested 2026-11-20)

- `https://www.linkedin.com/search/results/people/?network=%5B%22F%22%2C%22S%22%5D&currentCompany=%5B%22<id>%22%5D` works: 1st and 2nd degree only, filter kept in the address. Each card shows degree, headline, mutual connections and a Connect, Follow or Message button (never click). Without `network`, 3rd+ people appear too.
- `keywords=` with `currentCompany` works and finds title matches (a 1st-degree Head of Product turned up that way when the plain search showed only marketing and growth people). `pastCompany=%5B"<id>","<id>"%5D` is honored; it returned "No results found" for PointClickCare.
- The company id is not in the company page's links. On `/company/<slug>/`, read it from the page source: the id in `organizationDashCompaniesByUniversalName ... urn:li:fsd_company:<id>` (the first `fsd_company` id is the page's own; later ones are other pages). Ids: SimplePractice 2686631, PointClickCare 50625, OpenAI 11130470, Constant Contact 13156, Fellow.ai (`/company/fellow-ai/`) 11062575 (not confirmed: the past-company search on it gave no overlap). Tailscale 35653234, Top Hat (`/company/top-hat-hq/`, not `/top-hat/`) 925855, 1Password 18648301, Consilio (`/company/consilio-llc/`; `/consilio/` is another company, 241404) 5505. Dutch Vet (`/company/dutchpet/`) 74357540. Pomerleau (`/company/pomerleau-inc./`) 570096. Lightning Labs, the bitcoin one (`/company/lightning-labs-inc/`; `/lightning-labs/` is a small consultancy) 18291957. Centro (Ortnec) (`/company/centro-team/`) 7198824. KYBER1 (`/company/kyber1/`) 112961964. Duolingo 2973736. Instrumentl 17968251. Take the slug from the posting's company link, not a guess.
- A job posting (`/jobs/view/<id>/`) carries no "Meet the hiring team" block when the hirer didn't add one (none on SimplePractice or PointClickCare), and no "connections work here" line; that line appears only on the job cards in the "more jobs" list. A closed posting reads "No longer accepting applications", or "Not currently accepting applications" (Quizlet, 2026-12-09).
- Premium: a "Premium" label sits above his name in the left profile card on the feed.
- A former employee (Smita, ex-SimplePractice CMO) is not in a `currentCompany` search; she showed up only as the mutual connection on the 2nd-degree cards.

## Under-10-applicants search pages (2026-11-20)

`/jobs/search-results/?keywords=…&geoId=101174742&f_EA=true&f_TPR=r604800` showed 58 results; `&start=25` kept both filters and gave 25 cards, none repeated from page 1, all under a day old. The cards' ids came from `div[role=button][componentkey]` as above.

## Uncapped fresh passes run deep on broad queries (2026-11-21)

With no page cap, the past-24-hours pass for "product growth" OR … OR "AI product" in Canada kept returning full pages of 25 well past page 10: the OR keywords match almost every product or AI job posted that day. Pages 5–14 held nothing at director level that was not already stored. The run stopped a query after 3 pages in a row with no new plausible card (pages read: 3, 14, 1 and 5 for the four Canada queries; 4, 4, 1 and 3 in the under-10-applicants pass).

## `eval(sessionStorage.x)` refused after a full navigation (2026-11-21)

Unlike 2026-11-20, `eval` of a stored script on `/search/results/content/` after a fresh navigation failed with LinkedIn's CSP ("'unsafe-eval' is not an allowed source"). Paste the script per page. Storing card rows in `sessionStorage` across job-search pages still worked, and dumping them into a `<pre>` for `get_page_text` avoided the 1,000-character tool-output cut.

## `localStorage` wiped; `window.name` kept state and `(0,eval)` ran (2026-11-23)

Keys written to `localStorage` were gone on the next call (LinkedIn clears unknown keys). A JSON blob in `window.name` survived every navigation within linkedin.com (it is cleared on the jump to x.com), and `await (0,eval)(JSON.parse(window.name).F)(…)` ran stored card, posting and similar-jobs scripts on job-search, job-view and posts-search pages without a CSP refusal. Known job ids went into the blob once, so each results page returned only unseen cards.

## Posts search loads about 30 posts when `main` is scrolled (2026-11-23)

`window.scrollTo` loaded no more than 6 to 9 posts. Setting `document.querySelector('main').scrollTop = scrollHeight` and clicking the "Show more results" button between waits loaded 22 to 42 posts a query.

## Posts search still 3 posts a query, past week too (2026-11-23, second run)

All five hiring queries showed 3 posts, with `past-24h` and with `past-week`, even after scrolling `main` and clicking "Show more results" eight times. 18 posts judged, none a fitting role. Same-day repeat runs find almost nothing new: of 1,161 search cards, 282 passed the title filter, and nearly every strong one was a repost of a role already stored under another id (Mercury, ClickHouse, Spellbook, Affirm, Aha!, Xe, Epic Games). Check the company in `data/<p>/jobs/` before opening a posting.

## Hunt 2026-11-24: window.name lost on an lnkd.in hop; past-24h pages stay full

Following an `lnkd.in` link (even one that lands back on a LinkedIn job) clears `window.name`, so the stored card and posting scripts are gone; re-store them after any off-site hop. The broad past-24-hours queries kept returning full 25-card pages to `start=225` (query 2 and 4 hit the 10-page cap), almost all loose matches; of 864 cards, the title filter kept about 200 and only one posting a day later was both new and a plausible fit. The "Director of Growth, Haystack" posting came back a third time under a new id (4494097839).

## Hunt 2026-11-28: localStorage kept, eval allowed everywhere; reposts under new ids

`localStorage` survived every navigation within linkedin.com this run (unlike 2026-11-23), and `await eval(localStorage.x)` ran stored card, posting and similar-jobs scripts on job-search, job-view and posts-search pages. 1,269 cards over 83 result pages; the title filter kept 504. Posts search again gave 3 posts a query (`past-24h` and `past-week`, with or without the date sort). Xe's Head of Consumer NAM and Legend's VP Product came back under new LinkedIn ids weeks after he closed the first copies; an id check alone let them through. Check company + title in `data/<p>/jobs/` before saving any LinkedIn job, not only before opening it.

- 2026-12-06: some postings end with a "… more" button after the last line. Clicking it added nothing (First Person Labs, Thomson Reuters); the posting above it is already whole, so drop the "… more" line when saving.
- 2026-12-06: "limited to persons with indefinite right to work in the United States" (S&P Global) excludes TN holders, since TN is temporary. Treat it like a citizenship or green-card requirement: `us_only`.
- 2026-12-06: `javascript_tool` cuts output at about 1,000 characters. To read many cards at once, store them in `localStorage` across searches, then write them into a `<pre>` in `main` and read it with `get_page_text`.
- 2026-12-07: on a free account the 1st+2nd-degree company search (Duolingo) named only 3 people, then showed "<first name>, find people with no limits … Get unlimited profile searches with Premium Business" and listed the rest as "LinkedIn Member". Treat that block as the commercial-use limit: stop people searches for the run.
- 2026-12-07: company ids: Meta 10667, NDot AI (`/company/ndot-ai/`) 123414056. The NDot people search (1st+2nd) showed the "find people with no limits" upsell and no results: the monthly people-search limit, after 13 searches this month. The Zebra 2536387 (slug thezebraco; /company/thezebra/ redirects to an unrelated "ZEBRA"), Jeeves 42083986 (tryjeeves), Pindrop 2326557, Samsara 6453825, Siena AI 86800445, Faro Health 18798402 (now "Faro AI", faroaiinc). When the page source has no `fsd_company`, the id is in the page's own `currentCompany=%5B%22<id>` link. The Premium Business block hides hiring managers as "LinkedIn Member"; the company's own leadership page named them instead (thezebra.com/about, pindrop.com/company with LinkedIn links), and a `keywords=CEO` search with `currentCompany` names a CEO the plain search hides.

## Hunt 2026-12-08
- `localStorage` was wiped again between pages; storing the scripts in `window.name` and running them with `(0,eval)(JSON.parse(window.name).X)` worked on search, job-view and posts-search pages. A cross-site navigation (to x.com) replaces `window.name`, so re-store the scripts before going back to LinkedIn.
- The past-24h pass for the broadest Canada query filled all 10 pages (the cap); the other queries ran out at 1 to 7 pages.
- The "More jobs" block repeats across source postings: Instrumentl and First Person Labs returned the same 12 cards. Pick sources with different titles.
- Closed check: a closed posting reads "No longer accepting applications" (3 of 15 checked). Test with `innerText.includes(...)`: a regex alternation with "Apply" can match nav text first.
- `javascript_tool` output stops at about 1,000 characters; for posts searches, write the filtered list into a `<pre>` and read it with `get_page_text`.
- 2026-12-08: free account hit the 'find people with no limits' block on the first PayPal people search (id 1482, 14 searches that month). Own-connections page: filter by Companies (typeahead, multi-select, Show results) works as a page read for current-company 1st-degree check; the search box is name-only.

## Hunt 2026-12-10 (second run)
- After `linkedin_posting.js` answered `ok`, LinkedIn re-rendered `main` and the `<pre>` was gone before `get_page_text`. What worked: in the same call, copy `main.innerText` up to "Benefits found in job post" / "Set alert for similar jobs" / "See how you compare" into a `<pre>` that replaces `document.body`'s children, then `get_page_text`.
- Fenix rejects a `foundVia` that is not a URL (400 "Invalid URL"), and the posts search page exposed no post address. The two jobs found through LinkedIn posts were saved without `foundVia`, with a "Found via: LinkedIn hiring post by <author>, <date>" line in `whyGood`.
