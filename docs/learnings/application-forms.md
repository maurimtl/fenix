
## Oracle Cloud HCM (Candidate Experience) yes/no pills (2026-12-09, ACI Worldwide)

Yes/No answers are `<button>` pills, one pair per question. Clicking the first "Yes"/"No" inside a container that holds several questions answers the wrong one (it set "at least 16 years of age" to No). Walk up from the question's text node only until a container with exactly two Yes/No buttons, then click; check every pill on a screenshot before handing over. "If yes, name of the person that referred you" is required even after "No": put "N/A".

## Lever: "By clicking Submit Application" lines are required checkboxes (Aledade, 2026-12-09)

Some Lever forms put the privacy-policy agreement and the "all statements are true" certification in as required checkboxes whose only label is "Submit Application". They read like footer text, so they get missed and the submit fails. Find them by the question text `By clicking "Submit Application"`. They are consent and attestation boxes, so fenix-apply never ticks them on its own: list both at the hand-over and tick them only on the person's yes for that form.

## UltiPro (UKG): "This opportunity is currently not available" while LinkedIn shows the job open (Surgical Information Systems, 2026-12-09)

LinkedIn's "Apply on company website" for SIS's VP AI Transformation (posted an hour earlier) pointed at `recruiting.ultipro.com/<tenant>/JobBoard/<board>/OpportunityDetail?opportunityId=<id>`. Signed in or not, both the detail and the `OpportunityApply` pages said the opportunity was not available, and the board's own search (`POST …/JobBoardView/LoadSearchResults`) listed 5 other jobs without it. The board's search is the quick check for whether UltiPro has published a role; when it hasn't, don't mark the job closed off the UltiPro page alone while LinkedIn still accepts applications: retry later.

## RBC rejects a long CV file name (2026-12-10)

RBC's own form (jobs.rbc.com/ca/en/apply) refused "Mauricio Idarraga - RBC - Director Product Management & Strategy - AI & Digital Transformation.pdf" as too long. Upload a copy with a short name and no spaces (`.scratch/hunt/Idarraga_CV_RBC.pdf`); the original stays in `data/<p>/cvs/`. The upload then raised a browser alert box, which only the person can answer.

## UHG (Optum) Taleo says "no longer available" while the careers site lists the job (2026-12-10)

Optum's VP of Product, Agentic Platform (req 2403976) showed on careers.unitedhealthgroup.com with an Apply button, but its target, `uhg.taleo.net/careersection/10000/jobapply.ftl?job=2403976`, said "The job is no longer available" even signed in, and so did `jobdetail.ftl`. Taleo's own search redirects to the careers site, which still listed the req. Same rule as UltiPro: don't mark it closed off Taleo alone; retry later. Taleo first asks the person to accept a privacy agreement and sign in.

## Dropbox (Greenhouse embed) question wording (2026-12-10)

dropbox.jobs loads the form in an iframe; open `job-boards.greenhouse.io/embed/job_app?for=dropbox&token=<id>` directly. Its sponsorship question says "(ie: H-1B visa)", but the options are "No, I can work for any US employer without sponsorship (eg: US citizen, permanent resident, EAD…)" and "Yes… (eg: … H-1B, TN, etc.)": the Yes option names TN, so the answer is Yes. Typing "No" and pressing Enter picks the wrong one: read the options first. Current Location is "Country - Region" ("US - Florida"); the school list has Université de Montréal but no Montreal Concordia; "Location Cost Tier" is optional (Miami is Dropbox's lowest-pay zone), so leave it blank.

## Microsoft careers (Eightfold) needs a sign-in before the form (2026-12-10)

"Apply now" on apply.careers.microsoft.com opens a sign-in box (Microsoft, LinkedIn, Google or Facebook account) before any question shows. The person signs in; then fill.

## Where four more application sites stop (2026-12-10)

- Disney (`join.disneycareers.com/.../apply?jobSeqNo=…`, Phenom): no sign-in up front; page 1 has the résumé upload (a hidden file input `find` can reach), a required street address, and three consent questions that only the person answers before Next. The "how did you hear" list has no LinkedIn option; a LinkedIn post is "Social Media".
- Newfold Digital / Network Solutions (Workday `web.wd1`): every Apply path starts with Create Account or Sign In.
- Scotiabank (`jobs.scotiabank.com/talentcommunity/apply/<id>`): Apply redirects to the careers home until the person signs in to the talent community.
- Grant Thornton (Oracle Cloud `ehzq.fa.us2.oraclecloud.com`): asks for the email address, a terms checkbox and then an emailed code before the form.

## Red Ventures auto-rejects a sponsorship Yes, TN included (2026-12-11)

The AI Product Management & Delivery Leader application answered Yes to needing sponsorship (correct for TN), and an automatic email rejected it the next morning: "not open to visa sponsorship or transfer … including H-1B, F-1, OPT, STEM-OPT, or TN". Red Ventures says some of its roles sponsor, but the posting doesn't say which. Before applying to a Red Ventures role for someone who needs TN, look in the posting for a sponsorship line; if there is none, flag the risk in the pre-check rather than spend a tailored CV on it.

## Newfold Workday résumé autofill mangles the work history (2026-12-11)

Autofill on the Fenix CV PDF made junk entries: the headline became a job with his name as the company, titles were split ("VP" / company "M&A"), and company names ended up in descriptions. Delete the junk entries, then set title, company, location and description from the CV text (`pdftotext -layout`). Workday's React inputs accept the native value setter plus `input`/`change` events. Saved steps survive the tab closing: reopen the apply URL and Continue without re-uploading. It also defaulted Country to Canada (US roles: switch to United States, Florida) and the education entry kept the latest year (2026, from Stanford); fix it to the degree's own year.

An Oracle Cloud (Grant Thornton) or SuccessFactors (Scotiabank) session belongs to its tab: if Claude's tab group disappears, reopening the URL lands on the job page, not the form.
