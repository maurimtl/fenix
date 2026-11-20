import type { OutreachContact, OutreachDraft, OutreachRecord } from "@/lib/store/schemas";
import { numberTokens } from "@/lib/store/claims";

type Channel = OutreachDraft["channel"];
type Event = "sent" | "replied";

const ASK_RELATIONS: OutreachContact["relation"][] = ["first_degree", "past_colleague"];
export const LONG_SHOT_APPLICANTS = 100;
export const LONG_SHOT_FIT = 85;
export const ASK_WAIT_BUSINESS_DAYS = 2;
export const FREE_CONNECT_NOTES_PER_MONTH = 3;

/** Stable per person, so a retried save rewrites the same contact instead of adding one. */
export function contactId(c: { name: string; title?: string | null; linkedinUrl?: string | null; email?: string | null }): string {
  if (c.linkedinUrl) {
    try {
      return `li:${new URL(c.linkedinUrl).pathname.replace(/\/+$/, "").toLowerCase()}`;
    } catch {
      return `li:${c.linkedinUrl.trim().replace(/\/+$/, "").toLowerCase()}`;
    }
  }
  if (c.email) return `mail:${c.email.trim().toLowerCase()}`;
  return `name:${c.name.trim().toLowerCase()}|${(c.title ?? "").trim().toLowerCase()}`;
}

export const draftId = (contact: string, channel: Channel) => `${contact}#${channel}`;

const logId = (draft: string, event: Event) => `${draft}@${event}`;

/** Records a sent or replied mark with a copy of the draft. A repeat is a no-op; a reply needs a send first. */
export function addLogEvent(
  o: OutreachRecord,
  draftIdValue: string,
  event: Event,
  at: string,
): { ok: true; logged: boolean } | { ok: false; reason: "unknown_draft" | "not_sent" } {
  const draft = o.drafts.find((d) => d.id === draftIdValue);
  const sent = o.log.find((l) => l.draftId === draftIdValue && l.event === "sent");
  if (!draft && !sent) return { ok: false, reason: "unknown_draft" };
  if (event === "replied" && !sent) return { ok: false, reason: "not_sent" };
  if (o.log.some((l) => l.draftId === draftIdValue && l.event === event)) return { ok: true, logged: false };
  const contact = draft ? o.contacts.find((c) => c.id === draft.contactId) : undefined;
  o.log.push({
    id: logId(draftIdValue, event),
    draftId: draftIdValue,
    event,
    at,
    to: sent?.to ?? contact?.name ?? draft!.contactId,
    relation: sent?.relation ?? contact?.relation,
    channel: sent?.channel ?? draft!.channel,
    text: sent?.text ?? draft!.text,
  });
  return { ok: true, logged: true };
}

/** Takes back one mark. A send that has a reply stays until the reply is taken back. */
export function undoLogEvent(o: OutreachRecord, id: string): { ok: true; removed: boolean } | { ok: false; reason: "has_reply" } {
  const entry = o.log.find((l) => l.id === id);
  if (!entry) return { ok: true, removed: false };
  if (entry.event === "sent" && o.log.some((l) => l.draftId === entry.draftId && l.event === "replied")) {
    return { ok: false, reason: "has_reply" };
  }
  o.log = o.log.filter((l) => l.id !== id);
  return { ok: true, removed: true };
}

/** Someone he knows works there: ask them before applying. */
export const askFirst = (o: OutreachRecord | null | undefined) => !!o?.contacts.some((c) => ASK_RELATIONS.includes(c.relation));

/** A crowded posting, a check that found nobody, and a fit under the bar. An unchecked job is never a long shot. */
export function isLongShot(job: { applicants: number | null; fitScore: number | null; outreach: OutreachRecord | null | undefined }) {
  return (
    !!job.outreach?.checkedAt &&
    job.outreach.contacts.length === 0 &&
    (job.applicants ?? 0) >= LONG_SHOT_APPLICANTS &&
    job.fitScore != null &&
    job.fitScore < LONG_SHOT_FIT
  );
}

/** The moment `days` business days (Mon–Fri, UTC, no holidays) after `from`. */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}

export function askStatus(o: OutreachRecord | null | undefined, now: Date) {
  const ask = askFirst(o);
  const sends = (o?.log ?? []).filter((l) => l.event === "sent" && l.relation && ASK_RELATIONS.includes(l.relation));
  const first = sends.map((l) => l.at).sort()[0] ?? null;
  const replied = sends.some((s) => o!.log.some((l) => l.draftId === s.draftId && l.event === "replied"));
  const waitOver = first ? now >= addBusinessDays(new Date(first), ASK_WAIT_BUSINESS_DAYS) : false;
  return { askFirst: ask, sentAt: first, replied, waitOver };
}

const sameMonth = (iso: string, now: Date) => {
  const d = new Date(iso);
  return d.getUTCFullYear() === now.getUTCFullYear() && d.getUTCMonth() === now.getUTCMonth();
};

/** Filtered LinkedIn people searches run this calendar month (UTC), across every job. */
export const searchesThisMonth = (all: (OutreachRecord | null | undefined)[], now: Date) =>
  all.reduce((n, o) => n + (o?.searches ?? []).filter((s) => sameMonth(s.at, now)).reduce((m, s) => m + s.count, 0), 0);

/** Connection notes marked sent this calendar month; LinkedIn's own counter wins when the skill can read it. */
export const notesSentThisMonth = (all: (OutreachRecord | null | undefined)[], now: Date) =>
  all.reduce((n, o) => n + (o?.log ?? []).filter((l) => l.event === "sent" && l.channel === "linkedin_connect" && sameMonth(l.at, now)).length, 0);

/** Numbers in drafts that the career record and stories don't back. No sources: every number is unbacked. */
export function unbackedInDrafts(drafts: { id: string; subject?: string | null; text: string }[], sources: Set<string> | null) {
  const hits: { draftId: string; token: string }[] = [];
  for (const d of drafts)
    for (const { token, key } of numberTokens(`${d.subject ?? ""}\n${d.text}`)) if (!sources?.has(key)) hits.push({ draftId: d.id, token });
  return hits;
}
