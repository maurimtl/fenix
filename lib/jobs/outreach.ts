import type { OutreachContact, OutreachDraft, OutreachRecord } from "@/lib/store/schemas";

type Channel = OutreachDraft["channel"];
type Event = "sent" | "replied";

const ASK_RELATIONS: OutreachContact["relation"][] = ["first_degree", "past_colleague"];
export const LONG_SHOT_APPLICANTS = 100;
export const LONG_SHOT_FIT = 85;
export const ASK_WAIT_BUSINESS_DAYS = 2;
export const FREE_CONNECT_NOTES_PER_MONTH = 3;

/** Stable per person, so a retried save rewrites the same contact instead of adding one. */
export function contactId(c: { name: string; title?: string | null; linkedinUrl?: string | null; xUrl?: string | null; email?: string | null }): string {
  if (c.linkedinUrl) return `li:${urlPath(c.linkedinUrl)}`;
  if (c.xUrl) return `x:${urlPath(c.xUrl)}`;
  if (c.email) return `mail:${c.email.trim().toLowerCase()}`;
  return `name:${c.name.trim().toLowerCase()}|${(c.title ?? "").trim().toLowerCase()}`;
}

function urlPath(url: string): string {
  try {
    return new URL(url).pathname.replace(/\/+$/, "").toLowerCase();
  } catch {
    return url.trim().replace(/\/+$/, "").toLowerCase();
  }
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

export type SentMessage = {
  name: string;
  title?: string | null;
  linkedinUrl?: string | null;
  xUrl?: string | null;
  email?: string | null;
  relation: OutreachContact["relation"];
  channel: Channel;
  text: string;
  at: string;
};

/**
 * Logs a message the person wrote and sent themselves. It goes in the log only: no contact, no draft, no number check.
 * Keyed by channel and send time, so a retry is a no-op even if it adds a link, and a second message is its own entry.
 */
export function recordSent(o: OutreachRecord, m: SentMessage): { logged: boolean; draftId: string } {
  const id = `hand:${m.channel}#${new Date(m.at).toISOString()}`;
  if (o.log.some((l) => l.id === logId(id, "sent"))) return { logged: false, draftId: id };
  o.log.push({
    id: logId(id, "sent"),
    draftId: id,
    event: "sent",
    at: m.at,
    to: m.name,
    relation: m.relation,
    channel: m.channel,
    text: m.text,
    url: m.linkedinUrl ?? m.xUrl ?? null,
  });
  return { logged: true, draftId: id };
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

/** `sameCompany` holds the logs of the person's other jobs at this company: an ask sent for one role counts for all. */
export function askStatus(o: OutreachRecord | null | undefined, now: Date, sameCompany: OutreachRecord["log"][] = []) {
  const ask = askFirst(o);
  const logs = [o?.log ?? [], ...sameCompany];
  const asks = logs.flatMap((log) =>
    log
      .filter((l) => l.event === "sent" && l.relation && ASK_RELATIONS.includes(l.relation))
      .map((s) => ({ at: s.at, replied: log.some((l) => l.draftId === s.draftId && l.event === "replied") })),
  );
  const first = asks.map((a) => a.at).sort()[0] ?? null;
  const replied = asks.some((a) => a.replied);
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
