# X (Twitter)

## Search for hiring posts

`https://x.com/search?q=<query>&f=live` opens the Latest tab for a signed-in account (tested 2026-11-13). Operators work in the address: quoted phrases, `OR`, parentheses and `-filter:replies`. One query for `("we're hiring" OR "hiring a") ("head of product" OR "VP product" OR "head of growth") -filter:replies` returned six posts in a day; two or three were real openings.

Each post is an `article[data-testid="tweet"]`; its `time` element has the date and `[data-testid="tweetText"]` the text. A signed-in session shows `[data-testid="SideNav_AccountSwitcher_Button"]`.

Marc Baselga (@MarcBaselga, who runs the Supra community of product leaders) posts a curated list of open product-leadership roles every two weeks; his posts come up in these searches and are worth opening.

X's terms restrict automated reading. The hunt runs at most four searches a run in the person's own session, reads only, and stops on any restriction notice.

- 2026-12-06: the Latest tab (`f=live`) for the hiring-phrase searches returned tweets from Jul–Nov, nothing from the past days, on both the title and the AI-PM query. Treat an X pass with no recent tweets as "nothing new", not as a failure.
- 2026-12-07: adding `since:YYYY-MM-DD` to the query fixes the stale Latest tab: `hiring ("head of product" OR "VP product") since:2026-12-01 -filter:replies&f=live` returned Dec 1–6 tweets, where the same search without it returned only October. Job-board bots (Jobspresso, Big Remote Job) repost real roles there; Help Scout's Head of Product came from one. Strip addresses from `javascript_tool` output (it refuses text with query strings).
- 2026-12-10: confirmed again: without `since:` the Latest tab returned only Oct 24 – Nov 20 tweets; with `since:2026-12-07` it returned Dec 7–9. Always add `since:` (three days back).
