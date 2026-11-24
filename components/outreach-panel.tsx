"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { useProfile } from "@/components/use-profile";
import { apiPath } from "@/lib/profile-url";
import type { OutreachRecord } from "@/lib/store/schemas";

type Log = OutreachRecord["log"][number];
type View = {
  outreach: OutreachRecord;
  askStatus: { askFirst: boolean; sentAt: string | null; replied: boolean; waitOver: boolean };
  sameCompany: { jobId: string; title: string; log: Log[] }[];
};

const RELATION: Record<OutreachRecord["contacts"][number]["relation"], string> = {
  first_degree: "1st degree",
  second_degree: "2nd degree",
  past_colleague: "past colleague",
  hiring_team: "hiring team",
  email_history: "emailed before",
};
const CHANNEL: Record<OutreachRecord["drafts"][number]["channel"], string> = {
  linkedin_message: "LinkedIn message",
  linkedin_connect: "Connection note",
  email: "Email",
  x_message: "X message",
};
const httpLink = (url: string | null | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA");

export function OutreachPanel({ jobId, view }: { jobId: string; view: View }) {
  const profile = useProfile();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { outreach: o, askStatus: ask, sameCompany } = view;
  const contacts = new Map(o.contacts.map((c) => [c.id, c]));
  const entry = (draftId: string, event: "sent" | "replied") => o.log.find((l) => l.draftId === draftId && l.event === event);
  const draftIds = new Set(o.drafts.map((d) => d.id));
  const earlier = o.log.filter((l) => l.event === "sent" && !draftIds.has(l.draftId));

  async function change(method: "POST" | "DELETE", body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiPath(profile, `/jobs/${jobId}/outreach`), {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 404) {
        setError("This draft was replaced by a newer check; the page now shows the current drafts.");
        router.refresh();
      } else if (!res.ok) setError(res.status === 409 ? "Take back the reply first." : "That didn't save.");
      else router.refresh();
    } catch {
      setError("That didn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="block">
      <h2>Warm route</h2>
      <p className="muted small">
        {o.checkedAt ? `Checked ${day(o.checkedAt)}` : "Not checked yet"}
        {o.premium === true ? " · LinkedIn Premium" : o.premium === false ? " · free LinkedIn account" : ""}
      </p>
      {(o.checkedAt || ask.askFirst || ask.sentAt) && (
        <p className="warm-plan">
          {ask.askFirst || ask.sentAt
            ? ask.replied
              ? "They replied: apply when ready."
              : ask.sentAt
                ? ask.waitOver
                  ? `Asked ${day(ask.sentAt)}, no reply after 2 business days: apply now.`
                  : `Asked ${day(ask.sentAt)}: apply after a reply or 2 business days.`
                : "Ask first: send the referral ask, then apply after a reply or 2 business days."
            : o.contacts.length
              ? "Apply now, then send the hiring-team note."
              : "Nobody found at this company."}
        </p>
      )}
      {sameCompany.flatMap((j) =>
        j.log
          .filter((l) => l.event === "sent")
          .map((l) => (
            <p key={`${j.jobId}${l.id}`} className="banner banner-check">
              Already contacted {l.to} on {day(l.at)} for {j.title}.
            </p>
          )),
      )}

      {o.contacts.length > 0 && (
        <ul className="warm-contacts">
          {o.contacts.map((c) => (
            <li key={c.id}>
              {httpLink(c.linkedinUrl ?? c.xUrl) ? (
                <a href={httpLink(c.linkedinUrl ?? c.xUrl)!} target="_blank" rel="noreferrer">
                  {c.name}
                </a>
              ) : (
                <strong>{c.name}</strong>
              )}
              {c.title && <span className="muted">, {c.title}</span>}
              <span className="warm-relation">{RELATION[c.relation]}</span>
              {c.via && <span className="muted small"> · via {c.via}</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="warm-drafts">
        {o.drafts.map((d) => {
          const sent = entry(d.id, "sent");
          const replied = entry(d.id, "replied");
          const to = contacts.get(d.contactId);
          return (
            <article key={d.id} className="warm-draft">
              <div className="warm-draft-head">
                <strong>{CHANNEL[d.channel]}</strong>
                <span className="muted">to {to?.name ?? d.contactId}{d.channel === "email" && to?.email ? ` <${to.email}>` : ""}</span>
                {d.channel === "linkedin_connect" && <span className="muted small">{d.text.length}/200</span>}
              </div>
              {d.subject && <p className="small"><strong>Subject:</strong> {d.subject}</p>}
              <p className="prose">{d.text}</p>
              <div className="warm-actions">
                <CopyButton text={d.text} />
                {d.gmailDraftId && <span className="muted small">In your Gmail drafts</span>}
                {!sent && (
                  <button className="btn" disabled={busy} onClick={() => change("POST", { draftId: d.id, event: "sent" })}>
                    Mark sent
                  </button>
                )}
                {sent && <span className="small">Sent {day(sent.at)}</span>}
                {sent && !replied && (
                  <button className="btn" disabled={busy} onClick={() => change("POST", { draftId: d.id, event: "replied" })}>
                    Replied
                  </button>
                )}
                {replied && <span className="small">Replied {day(replied.at)}</span>}
                {(replied ?? sent) && (
                  <button className="btn" disabled={busy} onClick={() => change("DELETE", { logId: (replied ?? sent)!.id })}>
                    Undo
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {earlier.length > 0 && (
        <>
          <h3>Sent earlier</h3>
          <dl className="answers">
            {earlier.map((l) => {
              const replied = entry(l.draftId, "replied");
              return (
                <div key={l.id}>
                  <dt>
                    {CHANNEL[l.channel]} to{" "}
                    {httpLink(l.url) ? (
                      <a href={httpLink(l.url)!} target="_blank" rel="noreferrer">
                        {l.to}
                      </a>
                    ) : (
                      l.to
                    )}
                    , {day(l.at)}
                    {replied && ` · replied ${day(replied.at)}`}
                  </dt>
                  <dd className="prose">{l.text}</dd>
                  <dd className="warm-actions">
                    {!replied && (
                      <button className="btn" disabled={busy} onClick={() => change("POST", { draftId: l.draftId, event: "replied" })}>
                        Replied
                      </button>
                    )}
                    <button className="btn" disabled={busy} onClick={() => change("DELETE", { logId: (replied ?? l).id })}>
                      Undo
                    </button>
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
      {error && <p className="banner banner-fail" role="alert">{error}</p>}
    </section>
  );
}
