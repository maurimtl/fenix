# Job boards and application forms

## The watchlist title filter must include "SVP"

`boards.py` once matched titles with `vp` but not `svp`, so senior-VP roles only showed up through LinkedIn. The filter is `\b(director|head|s?vp|evp|vice president|chief|gm|general manager)\b.*\b(product|growth|ai)\b`. When a role surfaces on LinkedIn that the watchlist should have caught, check this filter first.

## Lenny's Jobs filters aren't in the URL

Set Job category, Level and Location by clicking each time. Cards don't link to the posting; find the role on the company's own board.

## Greenhouse: the second Attach button is the cover letter

On Greenhouse forms, the résumé and the cover letter each have an Attach button. Upload the CV to the résumé field and check the file name shown under it. (Noted in an earlier session; not re-verified since.)

## Greenhouse: typing can double the text

On some Greenhouse fields (seen on the Upsun embed, 2026-11-10), typing with the computer tool entered the text twice. Set text with `form_input` instead, then read the value back.

## iCIMS: sign-in lives in the emailed link, and the form is in a frame

On iCIMS (Avalara, 2026-11-10), the sign-in is tied to the link the person opens, not to a browser cookie: a fresh tab to the same job lands on the email and consent page again. Work in the tab they signed in on. The form sits in `iframe#icims_content_iframe` (same origin): read and fill it through `contentDocument`, but `find`, `read_page` and `file_upload` can't reach inside, so the person attaches the CV. Uploading a CV there overwrites fields already typed, so it goes first. Country and State/Province are search widgets whose options load on click: open them and pick by clicking.

- **Sparc (2026-11-09):** `sparcwork.com/roles/vp-product` is now a stats page (counts by country and city, top tools) with no job listings unless you upload a CV. Nothing to save from it.
- **remote100k (2026-11-09):** the product list is at `/remote-jobs/product`; each card gives company, age, posted pay and a `Remote:` country flag line, so Canada roles can be read off the list without opening them.

- **Lenny's Jobs (2026-11-10):** with Product Management, Canada and Director/VP/SVP levels set, the list shows about 16 cards and then 12 "Members Only" cards that need a sign-in. Typing "Canada" in Location can briefly reorder the options, so take a screenshot before clicking (a blind click picked Quebec City).
- **Codility (2026-11-10):** postings live on HiBob (`codility.careers.hibob.com/jobs/<id>`), rendered in a shadow DOM: `get_page_text` returns nothing, so walk the shadow roots in `javascript_tool` to read the text.

## HiBob: set fields with script, upload through the dialog

On Codility's HiBob form (2026-11-11), clicking a text field let another extension take over the tab: typing and screenshots failed with "Cannot access a chrome-extension:// URL of different extension" until the page was reloaded. Set text fields by walking the shadow roots and calling the native `value` setter plus `input`/`change` events, then read them back. Dropdowns and radios take normal clicks. "Add file" opens an "Add document" dialog; `find` locates its file input, `file_upload` works there, then click Done.

## Greenhouse: the API question list can miss sections

The `?questions=true` API doesn't list Greenhouse's Employment and Education sections; Motive's form (2026-11-11) required both. HEC Montréal is not in Greenhouse's school list, so use Concordia University (Bachelor's Degree, 2004). Set the phone country before the phone number, or the number is dropped. On the new job-boards.greenhouse.io forms the phone **Country** is its own required dropdown left of Phone, and résumé autofill does not set it: pick Canada (+1) there, then read it back (StubHub, 2026-12-08, was left blank). The same autofill fills first name, last name and email, so typing into them doubles the text; read the fields before typing.

## Supabase caps applications

Supabase's Ashby form allows 3 applications per person in 60 days (seen 2026-11-11).

## Teradata (careers.teradata.com): the résumé parser scrambles the profile

Teradata's careers site makes you create a profile (email plus a privacy box, the person's step), then parses the uploaded CV into Personal, Employment, Education and Skills steps before the questions. On 2026-11-11 the parser put "Fractional" as the employer, marked a past job as current, attached a title to the wrong company, set Quebec addresses to "Badakhshan" and added a duplicate education entry. Check every entry. The month/year date boxes ignore typed text; use the calendar button (year, then month). Removing an entry asks for a Delete confirmation, which is the person's click. Skills is optional.

## Jobgether on LinkedIn hides the hiring company

Jobgether reposts other companies' roles on LinkedIn as "on behalf of a partner company", with the company name removed and Jobgether handling the application. On 2026-11-12 its "Senior Director, Product Growth" (Canada, $250–300K) was Roofr's own posting word for word, and Roofr was already in the pipeline as Applied. Before saving a Jobgether role, search a distinctive phrase or pay band from it to find the real company, then dedupe and apply through that company's board.

Ladders does the same ("For our client, we are seeking…", a shortened description with the original pay band and benefits list). On 2026-11-13 its "VP, Horizontal AI Product (Remote)" was CrowdStrike requisition R30807 (Workday) and its "Senior Director, Product Growth" was Hello Heart's Greenhouse posting. Searching the exact title plus the pay band finds the original; save the role under the real company, not as a second row.

## iCIMS: attaching the CV inside the frame

`file_upload` and `find` can't see into `iframe#icims_content_iframe`, and loading the frame's own URL as the page just re-wraps it. On Kinaxis (2026-11-13) this worked instead: serve the one PDF from a throwaway local server on `127.0.0.1` (CORS allowed for the iCIMS origin only, plus `Access-Control-Allow-Private-Network: true`), then in `javascript_tool` use the frame's own `fetch`, `File` and `DataTransfer` to set `input[type=file].files` and dispatch `change`. The page reloads with the file name shown and fills name, phone and address from the CV. Stop the server straight after. Do it before typing anything, since the upload overwrites fields.

## Which job sources a script can read (tested 2026-11-13)

`scan.py` reads these without a browser. The exact requests are in `hunt_ats.py` and `hunt_feeds.py`; the quirks worth knowing:

- **Himalayas** (`himalayas.app/jobs/api/search?q=…&country=CA&seniority=Director`): `country` keeps roles that list the country plus roles open worldwide. `seniority` takes `Director` or `Executive`, one per request. It answers 429 after about ten quick requests, so the reader waits 3 seconds between them. The link it gives is a Himalayas page, not the company's posting.
- **Getro boards** (Communitech at `www1.communitech.ca`, Khosla, Accel, General Catalyst, Georgian, Radical): the job list is embedded in the board's public page (`/jobs?q=…`), 20 results per search and no paging. `api.getro.com` answers too, but its robots file disallows scripts, so the reader does not call it. The boards' robots files ask for 10 seconds between requests. `searchableLocations` adds parent regions ("North America" on a New York role), so only `locations` says where a role is. Accel and General Catalyst list remote.com reposts with the company named "Remote"; the reader drops them.
- **Wellfound** (`wellfound.com/role/r/<role>`): the remote role pages for `head-of-product` and `vp-of-product` exist; `director-of-product`, `head-of-growth` and any `/canada` path redirect away. Each listing has `acceptedRemoteLocationNames`.
- **Y Combinator** (`ycombinator.com/jobs/role/product-manager`): the `/canada` path matches California ("CA"), not Canada. `visa` says whether a role is US-only. Few roles at Director or above.
- **Mind the Product**: only the newest 20 roles are in the page; filters and paging go through an API its robots file disallows.
- **Workday** (`<tenant>.wd<N>.myworkdayjobs.com/wday/cxs/<tenant>/<site>/jobs`): 20 per page at most. Some sites accept a country filter (`locationCountry`, Canada is `a30a87ed25634629aa6c3958aa2b91ea`; CrowdStrike does, Nvidia does not). The list has no description or exact date; the posting's own address under `/wday/cxs/…` has both.
- **Amazon** (`amazon.jobs/en/search.json?base_query=product&country=CAN&sort=recent`): a loose text match, so the title filter does the work.
- **Himalayas' apply link needs a Himalayas account**, and its `pubDate` is when it listed the role, which can be months after the company posted it. Find the role on the company's own board for the link and the date.
- **Workday site names are not guessable.** `autodesk.wd1.myworkdayjobs.com/…/Ext` answers but holds 4 roles; Autodesk's main careers site is under another name. Read the site name off the company's careers page address.
- **Blocked for scripts, fine in Chrome:** startup.jobs (`?q=<title>&remote=true`) and hiring.cafe (`?searchState=` with URL-encoded JSON such as `{"searchQuery":"head of product"}`; it defaults to the country the visitor is in, from their connection, so a person who is travelling sees that country). To search another country, set it through the location button ("Choose location and work environment"): remove the old place, search Canada, Apply. The choice then sticks in the address.
- **Not worth reading:** Remote OK, Remotive, Working Nomads and Hacker News "Who is hiring" had no fitting senior product roles; Indeed and Glassdoor answer 403; TrueUp ignores its title filter in the address (Lenny's Jobs is built on it); ExecThread needs a LinkedIn sign-in; Built In has no path that restricts to Canada; a16z, Sequoia, Bessemer, Lightspeed, Kleiner Perkins and First Round show scripts a captcha.

## Google and Meta careers

- Google: `google.com/about/careers/applications/jobs/results?q="product manager"&location=Canada` returns a count ("5 jobs matched") and role titles in `h3` elements. A plain `q=product` matches 46 roles, mostly sales and engineering.
- Meta: `metacareers.com/jobsearch/?q=product manager&offices[0]=Toronto, ON&offices[1]=Montreal, Canada&offices[2]=Remote, Canada` keeps the offices in the address and shows "N Items".

## Autodesk (jobs.autodesk.com): consent pop-up on upload, and the dropdowns ignore Enter

Seen 2026-11-14. LinkedIn's Apply link lands on `jobs.autodesk.com/careers/job/<id>`; the form at `/careers/apply?pid=<id>` needs no account.
- Attaching the CV opens a "Data Privacy Agreement" pop-up (it also covers job recommendations by email). The upload only completes after "I Agree", which is the person's click. Attach the CV first, hand over for that click, then fill the rest.
- After the click, the parser fills email, name, phone, country, state and city. The phone shows as country code "(+1 514) Canada" plus the last seven digits, which is the right number.
- The Yes/No dropdowns do not select on Enter after typing. Open each one and click the option.
- "Save my answers for future applications" is ticked by default.
- Left for the person: the four voluntary disclosures, the Mutual Arbitration Agreement "Yes" (required, marked US roles only), and the Code of Business Conduct acknowledgement.

## Nubank's board is on Ashby

`boards.greenhouse.io/nubank` answers with no openings; the live board is `jobs.ashbyhq.com/nubank` (2026-11-14). Product manager roles are mostly not listed there; recruiters source for them directly.

## We Work Remotely timed out once

On 2026-11-14 the script scan printed `wwr: FAILED no answer timeout`; every other feed answered. If it fails again on the next run, check whether the feed address changed.

## Edward Jones (BrassRing): consents first, and the résumé upload is in a frame

Seen 2026-11-15. The Apply link on `careers.edwardjones.com` opens `sjobs.brassring.com` in a new tab and needs an account (the person's step). The application is a wizard, one page at a time, about 15 minutes:
1. "Are you currently employed with Edward Jones?"
2. Four required "I agree" buttons, all the person's: electronic communications, texting and automated calls, a request not to use AI "to augment your performance" during recruitment, and the privacy notice. Tell the person about the AI one before filling anything else.
3. Profile: résumé, legal name, street address, phone as `###-###-####`, how to receive authentication codes, optional work and education history.

The résumé's file input is inside the same-origin `profileBuilder` iframe, so `file_upload` cannot reach it. The iCIMS trick (a one-file server on `127.0.0.1`, then `fetch` inside the frame) did not work: the request never completed, most likely held by Chrome's local-network permission prompt. Ask the person to click Browse and pick the PDF, before any field is typed, because the upload refills the profile fields.

## Ashby's Location field doesn't find Montreal

On Runway's Ashby form (2026-11-15) the Location autocomplete answered "No results" to "Montreal", "Montr" and "Montréal", though its geo lookups were sent. "Canada" is listed, and that's what the owner picked. On Ashby forms, type "Canada" first.

## startup.jobs and Meta search quirks (2026-11-15)

- startup.jobs: `?q=head%20of%20product&remote=true` returned VP-of-product cards, not head-of-product ones; "head of growth" and "vp product" returned what they asked for. Wait about 7 seconds after loading before reading cards.
- Meta careers: with `offices[0]=Toronto, ON` the filter list showed only Montreal and Remote, Canada; Toronto was dropped. One result in all three.

## 2026-11-18 browser sources (non-LinkedIn)

- hiring.cafe: the location resets to the connection's country (Puerto Rico) on every address load, even with the search in the URL. Set Canada once (location button, remove the current one, type Canada, pick it, Apply), then change the query by retyping in the search box instead of navigating. Cards are plain text split on "See how many viewed or applied".
- Lenny's Jobs: the Location dropdown needs a click on the checkbox beside "Canada" and "Canada (remote)"; typing and pressing Enter selects nothing. Typing twice doubles the text.
- startup.jobs: `?q=head of product&remote=true` and `?q=vp product&remote=true` returned the same 26 VP-heavy cards; "head of growth" returned a different set.
- Meta careers: the Toronto, ON office dropped out of the filter; only Montreal and Remote, Canada stayed.
- hiring.cafe lists Aha!'s "VP, Product and UX" under the name "Roadmap"; the company's own page (aha.io) says all roles are filled.
- Rippling board postings (ats.rippling.com) can return 404 to the helper's description fetch while aggregators still list them (Ambyint VP Product).

## 2026-11-19 full hunt

- hiring.cafe opened on United States this time (from Montreal), not the connection's country; check the "N jobs · N companies - <country>" line every run.
- startup.jobs defaulted its location to Chicago with `remote=true` in the address; check the location chip before reading cards.
- Lenny's Jobs listed 1Password's Director of Product, AI Growth under a new title, "Director of Agent Access". `scan.py` keeps only titles with product, growth or AI words, so a renamed role like this one is missed; compare Lenny's titles against applied jobs by company.
- X Latest (`f=live`) for the hiring queries showed tweets back to Nov 12 a week later: few new posts a day, so most of the ~170 read were already old.
- Cursor's Ashby board (`cursor`) now lists SpaceXSI roles (Grok, X), e.g. "Regional Director, AI Deployment, Federal".
- ElevenLabs' board timed out in `scan.py` (one run; retry before changing anything). 11x answered NOT FOUND: it has moved boards or closed hiring.

## 2026-11-20 full hunt

- 11x answered NOT FOUND again, but 11x.ai/careers still links `jobs.ashbyhq.com/11x`: the board is empty, not moved. Keep the watchlist line.
- hiring.cafe opened on United States again. After switching to Canada the "203 jobs · 62 companies" line did not change; the page title ("… Jobs in Canada") and the card locations did. Check the title instead.
- Remote Rocketship's /ca/ director page listed Brim Financial's "Director, Product" (CA$130k–200k, first seen August), and Jobgether's Flashfood listing appeared there 16 hours after Flashfood's Greenhouse posting.

## A product role without "product" in its title slips past the scan (2026-11-21)

1Password's Ashby board lists "Director of Agent Access" (posted 2026-11-13, remote US or Canada); its description calls the role "Director of Product, AI Growth", which he had already applied to. The scan keeps titles with product or growth words, so a renamed role like this is missed; Lenny's Jobs surfaced it.

## Notes from 2026-11-23 (second run)

- `11x` in `watchlist-ai.txt` printed `NOT FOUND` on Ashby; its board has moved or closed.
- 1Password renamed "Director of Product, AI Growth" to "Director of Agent Access" on Ashby (same posting text). The scanner's title filter drops the new name because it has no "product" or "growth" in it.
- Clera's Ashby board (`clera`) is a recruiting marketplace posting for unnamed clients (306 roles), not a company board; don't save from it.
- On X, the account check `[data-testid=SideNav_AccountSwitcher_Button]` returned nothing; `a[data-testid=AppTabBar_Profile_Link]` gave the handle (`/maurimtl`).

## Dayforce application forms (TouchTunes / Octave Group, 2026-11-24)

- TouchTunes hires through Dayforce: `jobs.dayforcehcm.com/en-US/octavegroup/CANDIDATEPORTAL/jobs/<id>`. Each role is listed twice (a Montreal French/English listing and a US one) under the same Req number; apply to the listing for the person's location. Dayforce dates can be weeks older than LinkedIn's "Reposted" age.
- "Apply without an Account" works; no sign-in needed. Steps: Candidate Info → Questionnaire → Submit (the acknowledgement checkbox and an invisible reCAPTCHA sit on the Submit step).
- Uploading the CV to the "Resume Upload" field also runs Import Resume, which clears the personal fields already typed (only email, name and mobile survive). Upload the CV first, then fill the fields, or re-check them after the upload.
- Country, province, contact-method and source fields are search comboboxes: click, type, pick the option; `form_input` doesn't set them.

## Workday: Volaris / Gallery Systems (2026-11-24)

- `wd3.myworkdaysite.com/recruiting/volarisgroup/<brand>/…` needs an account; the person creates it, then "Apply Manually" walks 6 steps: My Information, My Experience, Application Questions, Voluntary Disclosures, Self Identify, Review.
- Workday text inputs take focus via JS (`[data-automation-id="formField-<name>"] input`.focus()) and then `computer type`; dropdowns are buttons that open `[role=option]` lists, clicked by text.
- "How Did You Hear About Us?" has no LinkedIn option; "Other Website" fits. Volaris asks "Have you ever worked for a CSI company" (Constellation Software) and a travel band.
- The terms-and-conditions checkbox sits on the Voluntary Disclosures step, so the person must tick it before Save and Continue.

## Hunt 2026-11-28: boards

- hiring.cafe redirects to `hiringcafe.com/classic?searchState=…`; the location line read "Canada" without changes. Cards are `div`s containing "Job Posting" and "View all".
- Lenny's Jobs (Canada, levels 5–7): 24 jobs, 12 of them "Members Only" (hidden without sign-in).
- startup.jobs: the `q=head+of+product` search returned the same VP list as `q=vp+product`; the page took his location as Sainte-Agathe-des-Monts.
- X Latest search for hiring phrases returns posts months old and mostly aggregator bots (VPO_GLOBAL, crypto_vazima, PMjobsUSA); 161 read, nothing new.
- 1Password renamed "Director of Product, AI Growth" to "Director of Agent Access" on Ashby (same posting text); `boards.py` drops it because the title has no product word.
- The hunt `seen` route refused one 154-key batch with a 400 and then took the same keys in batches of 20; cause not found.

- 2026-12-06: Lenny's Jobs shows about 24 cards signed out, then "Members Only" rows; reopening a filter after that brings up a sign-up dialog (close it and reload the page). Its card ages are TrueUp's, not the board's: Moloco's Director of PM, Consumer showed "5 days" but its Greenhouse board dates it December 2025, Chime and Roblox were months old too. Check the board date before calling a Lenny's role fresh.
- 2026-12-06: hiring.cafe now redirects to `hiringcafe.com/classic`. Location is in the top bar's picker (type "United States", pick it, Apply); sort with the "Sort by" menu ("Most recent"). A card's company name and posting link come from the card's `/job/<slug>` page, which links only to the company's site; find the posting on the company's own board (Pindrop's Greenhouse slug is `pindropsecurity`).
- 2026-12-06: Remote Rocketship's US pages (`/jobs/director-of-product/?sort=DateAdded`, `/jobs/head-of-product/?sort=DateAdded`) load with a Worldwide location; `get_page_text` returns nothing until the text is copied into a `<pre>` in `main`.
- 2026-12-07: TrueUp's weekly alert email ("<n> new jobs for you this week", from hello@trueup.io, Mondays) lists 8 roles, each linking straight to the company's posting (Greenhouse, Workday, Microsoft careers), with TrueUp's age ("5 days ago"). Those ages are the listing's, not the board's: Roblox's Ads Performance role showed "Today" but its Greenhouse board dates it January 2026, Moloco's Consumer role December 2025. Check the board date. `trueup.io/myjobs` (the full list) sends Chrome to a sign-in page; skip it. Lenny's Jobs runs on TrueUp, so the two overlap.

- **"Remote" with one US state can mean current residents only** (2026-12-07). Faro Health listed "Remote · California, United States"; its Workable form asked "Do you currently reside in California? (Position open to current California residents only)". When a remote posting names a single state, read the application form for a residency question before drafting a CV; relocation under a TN doesn't pass it.

## OpenAI caps applications (2026-12-08)
OpenAI's Ashby board refuses a 6th application within 180 days ("Candidates may not apply more than 5 times in any 180 day span"), and only says so at Submit. Count a person's OpenAI applications in the last 180 days before drafting a CV or filling the form, and spend the five on the roles they'd pick first.

## Hunt 2026-12-08: Cursor and xAI boards gone; xAI roles are on SpaceX's Greenhouse

- `cursor` (Ashby) and `xai` (Greenhouse) both answer 404 (also tried `anysphere`). xAI/SpaceXSI roles (Grok Bot, Grok Build, X, AI Deployment) are now on SpaceX's Greenhouse board `spacex` (3,379 jobs; `boards.py spacex:greenhouse` reads it in one pass). cursor.com/careers renders in JavaScript and shows no board link in its HTML; where Cursor posts now is not confirmed.
- SpaceX postings, xAI's included, carry an ITAR clause (US citizen, green card, refugee or asylee): a TN holder doesn't qualify, so they are `us_only`.
- `abnormalsecurity` (Greenhouse) answers 404 too; `abnormal` as well. `openevidence` and `Jasper%20AI` read 0 roles.
- 2026-12-08: hiring.cafe accepts the sort in the address: `searchState={"searchQuery":"head of product","sortBy":"date"}` (on `hiringcafe.com/classic`). It opened on Canada this time. A card's `/job/<slug>` page shows the posting summary and requirements without signing in.
- 2026-12-08: KEV Group's Greenhouse board (`kevgroup`) is read, but `boards.py` drops "Vice President, Payments" because the title has no product word.

## A bare home city in a Location field gets on-site roles auto-rejected (2026-12-08)

Vouch (Rippling ATS, GM Growth, SF/NY hybrid) rejected an application about 5½ hours after it went in, "due to our location policy outlined in our job description". The form's Location field said only the candidate's Canadian city, though they would relocate. Recruiters and screening rules read that field first. For an `exception_ok` role, write the relocation into the field itself, "<home city> (relocating to <office city>)", or, where the field only takes a real place, into the first free-text box.

## Hunt 2026-12-10

- Lenny's Jobs renumbered its levels: 1 Entry, 2 Mid, 3 Senior, 4 Senior++, 5 Director, 6 VP, 7 SVP/CXO. With Canada and levels 5–7 the past-week view showed no roles; clicking "Past month" did not change the radio (the page stayed on Past week).
- cursor.com/careers now renders and says "No open positions at this time"; its Ashby board is still gone. xai.com/careers/open-roles redirects to spacex.com/careers/jobs.
- LinkedIn dropped `f_SB2` (salary filter) from `/jobs/search-results/` addresses; the US queries ran without a salary filter.
- startup.jobs ignores most of the words in a search: "head of product" returned the same 25 "VP, Product …" cards as the default page. "director of product" and "head of growth" did change the results. Read the titles before trusting a search.
- Second run the same day: Lenny's "Past month" radio did take this time (Canada, levels 5–7: 4 roles; Past week: 0). `scan.py` read Nvidia's Workday board as `FAILED 429 Too Many Requests`.
- Microsoft's careers site has a JSON endpoint that answers `curl` without a browser: `https://apply.careers.microsoft.com/api/pcsx/position_details?position_id=<id>&domain=microsoft.com&hl=en` returns the title, locations, `postedTs` (Unix seconds) and the whole posting as HTML in `jobDescription`, pay band included.
- Disney's careers search answers `curl` at `www.disneycareers.com/en/search-jobs/…`; `jobs.disneycareers.com` now answers 301.
