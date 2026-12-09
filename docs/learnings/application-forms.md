
## Oracle Cloud HCM (Candidate Experience) yes/no pills (2026-12-09, ACI Worldwide)

Yes/No answers are `<button>` pills, one pair per question. Clicking the first "Yes"/"No" inside a container that holds several questions answers the wrong one (it set "at least 16 years of age" to No). Walk up from the question's text node only until a container with exactly two Yes/No buttons, then click; check every pill on a screenshot before handing over. "If yes, name of the person that referred you" is required even after "No": put "N/A".

## Lever: "By clicking Submit Application" lines are required checkboxes (Aledade, 2026-12-09)

Some Lever forms put the privacy-policy agreement and the "all statements are true" certification in as required checkboxes whose only label is "Submit Application". They read like footer text, so they get missed and the submit fails. Find them by the question text `By clicking "Submit Application"`. They are consent and attestation boxes, so fenix-apply never ticks them on its own: list both at the hand-over and tick them only on the person's yes for that form.

## UltiPro (UKG): "This opportunity is currently not available" while LinkedIn shows the job open (Surgical Information Systems, 2026-12-09)

LinkedIn's "Apply on company website" for SIS's VP AI Transformation (posted an hour earlier) pointed at `recruiting.ultipro.com/<tenant>/JobBoard/<board>/OpportunityDetail?opportunityId=<id>`. Signed in or not, both the detail and the `OpportunityApply` pages said the opportunity was not available, and the board's own search (`POST …/JobBoardView/LoadSearchResults`) listed 5 other jobs without it. The board's search is the quick check for whether UltiPro has published a role; when it hasn't, don't mark the job closed off the UltiPro page alone while LinkedIn still accepts applications: retry later.
