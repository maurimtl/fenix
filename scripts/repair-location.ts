// pnpm repair:location <person> [--write]
// Re-checks jobs saved as on-site or US-only against the location rules: a Canadian place (before any US one) is
// home_onsite, or country_ok when the listing says remote; OpenAI or Anthropic in San Francisco or New York is
// exception_ok. Prints every change; --write stores them. Jobs the person moved keep their stage.
import { reverdictJobs, type Reverdict } from "../lib/jobs/repo";
import { readAllJobs } from "../lib/store/jobs";
import { getSettings } from "../lib/store/profiles";
import { assertSlug } from "../lib/store/paths";

const args = process.argv.slice(2);
const profile = assertSlug(args.find((a) => !a.startsWith("--")) ?? "");
const write = args.includes("--write");

// Only names that mean a Canadian place on their own: no Victoria, Regina, Waterloo or Ottawa, and no province codes that are
// also country codes (NL, PE).
const CANADA =
  /\b(Canada|CAN|Ontario|Quebec|Québec|British Columbia|Alberta|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland|Toronto|Montr[eé]al|Vancouver|Calgary|Edmonton|Mississauga|Brossard|Gatineau|Winnipeg|Halifax|Saskatoon|Richmond Hill|North York|Markham|Kitchener)\b|,\s*(ON|QC|BC|AB)\b/;
// Any US place listed before the Canadian one keeps the job as it was; the dry run is the check on what this misses.
const US =
  /\b(USA|United States|U\.S\.|US|San Francisco|Bay Area|New York|NYC|Seattle|Boston|Chicago|Bellevue|Kirkland|Palo Alto|Santa Clara|Mountain View|Redmond|Austin|Denver|Atlanta|Los Angeles|Miami|Dallas|Houston|Phoenix|Philadelphia|Pittsburgh|Portland|San Diego|San Jose|Washington|California|Texas|Illinois|Massachusetts|Pennsylvania|Colorado|Georgia|Florida|Virginia|North Carolina|Utah|Arizona|Oregon|Michigan|Minnesota|Ohio|New Jersey)\b|,\s*(AL|AZ|CA|CO|CT|DC|FL|GA|IL|MA|MD|MI|MN|NC|NJ|NY|OH|OR|PA|TN|TX|UT|VA|WA|WI)\b/;
const EXCEPTION_COMPANY = /^(openai|anthropic)$/i;
const EXCEPTION_CITY = /San Francisco|New York|\bNYC\b/i;

const at = (re: RegExp, s: string) => s.search(re);

// The relocation rule applies only to a person whose exceptions say so.
const relocates = (await getSettings(profile)).exceptions.some(
  (e) => /openai|anthropic/i.test(e) && /san francisco|new york/i.test(e) && /relocat|move/i.test(e),
);

const changes: Reverdict[] = [];
for (const { data: d } of await readAllJobs(profile)) {
  if (d.remoteVerdict !== "onsite" && d.remoteVerdict !== "us_only") continue;
  // A job already re-checked (by this script or by hand) keeps its verdict.
  if (/Re-checked \d{4}-\d{2}-\d{2}:/.test(d.remoteEvidence ?? "")) continue;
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
  } else if (relocates && d.remoteVerdict === "onsite" && EXCEPTION_COMPANY.test(d.company.trim()) && EXCEPTION_CITY.test(loc)) {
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
