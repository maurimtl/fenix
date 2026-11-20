// pnpm repair:location <person> [--write]
// Re-checks jobs saved as on-site or US-only against the location rules: a Canadian place (before any US one) is
// home_onsite, or country_ok when the listing says remote; OpenAI or Anthropic in San Francisco or New York is
// exception_ok. Prints every change; --write stores them. Jobs the person moved keep their stage.
import { reverdictJobs, type Reverdict } from "../lib/jobs/repo";
import { readAllJobs } from "../lib/store/jobs";
import { assertSlug } from "../lib/store/paths";

const args = process.argv.slice(2);
const profile = assertSlug(args.find((a) => !a.startsWith("--")) ?? "");
const write = args.includes("--write");

const CANADA =
  /\b(Canada|CAN|Ontario|Quebec|Québec|British Columbia|Alberta|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland|Toronto|Montr[eé]al|Vancouver|Calgary|Edmonton|Ottawa|Waterloo|Mississauga|Brossard|Laval|Gatineau|Winnipeg|Halifax|Saskatoon|Regina|Richmond Hill|North York|Markham|Kitchener|Victoria)\b|,\s*(ON|QC|BC|AB|MB|SK|NS|NB|NL|PE)\b/;
const US =
  /\b(USA|United States|U\.S\.|US|San Francisco|New York|NYC|Seattle|Boston|Chicago|Bellevue|Kirkland|Palo Alto|Santa Clara|Mountain View|Redmond|Washington|California|Texas|Illinois|Massachusetts|Pennsylvania)\b|,\s*(AL|AZ|CA|CO|CT|FL|GA|IL|MA|MD|MI|MN|NC|NJ|NY|OH|OR|PA|TX|UT|VA|WA|WI)\b/;
const EXCEPTION_COMPANY = /^(openai|anthropic)$/i;
const EXCEPTION_CITY = /San Francisco|New York|\bNYC\b/i;

const at = (re: RegExp, s: string) => s.search(re);

const changes: Reverdict[] = [];
for (const { data: d } of await readAllJobs(profile)) {
  if (d.remoteVerdict !== "onsite" && d.remoteVerdict !== "us_only") continue;
  const loc = d.locationText ?? "";
  const ca = at(CANADA, loc);
  const us = at(US, loc);
  if (ca >= 0 && (us < 0 || ca < us)) {
    const remote = /\bremote\b/i.test(loc) && us < 0;
    changes.push({
      id: d.id,
      verdict: remote ? "country_ok" : "home_onsite",
      note: remote ? `listed as remote in Canada (${loc})` : `on-site or hybrid in Canada (${loc}), which the location rule now accepts`,
    });
  } else if (d.remoteVerdict === "onsite" && EXCEPTION_COMPANY.test(d.company.trim()) && EXCEPTION_CITY.test(loc)) {
    changes.push({ id: d.id, verdict: "exception_ok", note: "Exception: will relocate to SF or NYC for OpenAI or Anthropic" });
  }
}

const rows = await reverdictJobs(profile, changes, write);
rows.sort((a, b) => (b.fit ?? -1) - (a.fit ?? -1));
for (const r of rows) {
  const stage = r.stageFrom === r.stageTo ? `${r.stageTo}${r.kept ? " (left where you put it)" : ""}` : `${r.stageFrom} → ${r.stageTo}`;
  console.log(`${String(r.fit ?? "-").padStart(3)}  ${r.from} → ${r.to}  ${stage}  ${r.company} - ${r.title}`);
}
const moved = rows.filter((r) => r.stageFrom !== r.stageTo);
console.log(`${rows.length} verdict(s) changed, ${moved.length} job(s) change stage`);
if (!write && rows.length) console.log("dry run: nothing written (add --write to store them)");
