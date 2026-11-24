import { createCvLocked, findCv, updateCvLocked } from "@/lib/store/cvs";
import type { ClosedReason, JobStage, StageSetBy } from "./types";
import { getSettings } from "@/lib/store/profiles";
import { withProfileLock } from "@/lib/store/lock";
import { createJob, findJob, newJobId, readAllJobs, toJob, writeJob, type JobFile } from "@/lib/store/jobs";
import type { JobRecord } from "@/lib/store/schemas";
import { commitProfile } from "@/lib/store/history";
import { classify } from "./classify";
import { bestMatchOrder, mergePosted } from "./freshness";
import { CLOSED_REASON_LABEL, STAGE_LABEL } from "./format";
import { defaultTemplateId } from "@/lib/templates/registry";
import type { Overrides } from "@/lib/resume/schema";
import type { JobInput, OutreachPut } from "./schema";
import { addLogEvent, askStatus, notesSentThisMonth, recordSent, searchesThisMonth, undoLogEvent, type SentMessage } from "./outreach";
import { profileSources, unbackedInDrafts } from "@/lib/store/claims";

// Once a job reaches CV_READY or later, re-runs never move it back.
const AGENT_STAGES: JobStage[] = ["FOUND", "SHORTLISTED", "FILTERED_OUT"];

function moveStage(d: JobRecord, stage: JobStage, by: StageSetBy, at: string): void {
  if (d.stage === stage) return;
  d.stage = stage;
  d.stageSetBy = by;
  if (stage !== "CLOSED") d.closedReason = null;
  d.stageHistory = [...d.stageHistory, { stage, at, by }];
}

/** Stages in which the person has not applied yet. */
const PRE_APPLY_STAGES: string[] = ["FOUND", "SHORTLISTED", "CV_READY", "FILTERED_OUT"];

// Lookup and write happen under the profile lock, so two callers posting the same job make one file.
export async function upsertJob(profile: string, input: JobInput) {
  const settings = await getSettings(profile);
  const { jdText, ...facts } = input;
  return withProfileLock(profile, async () => {
    const now = new Date().toISOString();
    const existing = (await readAllJobs(profile)).find(
      (j) => j.data.source === input.source && j.data.sourceJobId === input.sourceJobId,
    );
    // Classified on the merged date, so a listing's "reposted yesterday" can't un-stale a job the board dates to last month.
    const posted = mergePosted(existing?.data ?? {}, input);
    // A re-save that sends no fit keeps the stored one, so a strong match isn't held as stale for the omission.
    const fitScore = "fitScore" in input ? input.fitScore : existing?.data.fitScore;
    const c = classify({ ...input, fitScore, postedAt: posted.postedAt }, settings);

    if (!existing) {
      const data = {
        ...facts,
        ...posted,
        id: newJobId(),
        baseMaxUsd: c.baseMaxUsd,
        compSource: c.compSource,
        stage: c.stage,
        stageSetBy: "agent",
        filterReason: c.filterReason,
        needsCheck: c.needsCheck,
        answers: [],
        stageHistory: [{ stage: c.stage, at: now, by: "agent" }],
        firstSeenAt: now,
        lastSeenAt: now,
        updatedAt: now,
      } satisfies JobRecord;
      const job = await createJob(profile, data, jdText ?? "");
      await commitProfile(profile, `job ${data.company} - ${data.title} added`, [job.file]);
      return { id: job.data.id, created: true, stage: job.data.stage };
    }

    const d = existing.data;
    // The first place a role was found stays; a later save from another source does not replace or clear it.
    if (d.foundVia) delete facts.foundVia;
    const reclassify = d.stageSetBy === "agent" && AGENT_STAGES.includes(d.stage);
    // A new body sent without a format is plain text; the old body's "md" must not outlive it.
    if (jdText != null && facts.jdFormat == null) d.jdFormat = undefined;
    if (facts.jdFormat == null) delete facts.jdFormat;
    // An old posting is a reason to look before applying; once the person has applied it is no longer a check.
    const needsCheck = PRE_APPLY_STAGES.includes(d.stage) ? c.needsCheck : c.needsCheck.filter((n) => n !== "stale");
    Object.assign(d, facts, posted, { baseMaxUsd: c.baseMaxUsd, compSource: c.compSource, needsCheck, lastSeenAt: now, updatedAt: now });
    if (reclassify) {
      moveStage(d, c.stage, "agent", now);
      d.filterReason = c.filterReason;
    }
    await writeJob({ ...existing, body: jdText ?? existing.body });
    await commitProfile(profile, `job ${d.company} - ${d.title} updated`, [existing.file]);
    return { id: d.id, created: false, stage: d.stage };
  });
}

export async function knownSourceIds(profile: string, source: string, ids: string[]) {
  const want = new Set(ids);
  return (await readAllJobs(profile))
    .filter((j) => j.data.source === source && want.has(j.data.sourceJobId))
    .map((j) => j.data.sourceJobId);
}

export async function jobsAtCompany(profile: string, company: string) {
  const needle = company.toLowerCase();
  return (await readAllJobs(profile))
    .map(toJob)
    .filter((j) => j.company.toLowerCase().includes(needle))
    .sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime())
    .slice(0, 50)
    .map(({ id, source, sourceJobId, company, title, stage }) => ({ id, source, sourceJobId, company, title, stage }));
}

export async function patchJob(
  profile: string,
  id: string,
  patch: { stage?: JobStage; closedReason?: ClosedReason; notes?: string | null; postingClosedAt?: string | null; postingClosedEvidence?: string | null },
) {
  return withProfileLock(profile, async () => {
    const job = await findJob(profile, id);
    if (!job) return false;
    const d = job.data;
    const now = new Date().toISOString();
    const moved = patch.stage !== undefined && patch.stage !== d.stage;
    if (moved) {
      moveStage(d, patch.stage!, "user", now);
      d.filterReason = patch.stage === "FILTERED_OUT" ? "manual" : null;
    }
    const reasonChanged = patch.closedReason !== undefined && patch.closedReason !== (d.closedReason ?? null);
    if (reasonChanged) d.closedReason = patch.closedReason;
    const notesChanged = patch.notes !== undefined && patch.notes !== (d.notes ?? null);
    if (patch.notes !== undefined) d.notes = patch.notes;
    const closedChanged = patch.postingClosedAt !== undefined && patch.postingClosedAt !== (d.postingClosedAt ?? null);
    if (closedChanged) {
      d.postingClosedAt = patch.postingClosedAt;
      d.postingClosedEvidence = patch.postingClosedEvidence ?? null;
    }
    if (!moved && !reasonChanged && !notesChanged && !closedChanged) return true;
    d.updatedAt = now;
    await writeJob(job);
    const reason = d.stage === "CLOSED" && d.closedReason ? `: ${CLOSED_REASON_LABEL[d.closedReason]}` : "";
    const what = moved || reasonChanged ? `moved to ${STAGE_LABEL[d.stage]}${reason}` : closedChanged ? (d.postingClosedAt ? "posting closed" : "posting reopened") : "notes edited";
    await commitProfile(profile, `job ${d.company} - ${d.title} ${what}`, [job.file]);
    return true;
  });
}

// Creates (or, on retry, updates) the job's one CV version and marks the job CV_READY.
// The profile lock makes a concurrent draft for the same job wait instead of creating a second version.
export async function draftVariant(profile: string, jobId: string, name: string, overrides: Overrides) {
  return withProfileLock(profile, async () => {
    const job = await findJob(profile, jobId);
    if (!job) return null;
    const d = job.data;
    const linked = d.cv ? await findCv(profile, d.cv) : null;
    const cvFile = linked
      ? (await updateCvLocked(profile, linked.data.id, undefined, (cv) => Object.assign(cv, { name, overrides }))).cv
      : await createCvLocked(profile, { name, templateId: await defaultTemplateId(profile), overrides });
    const variant = cvFile.data;

    const now = new Date().toISOString();
    const created = !linked;
    d.cv = variant.id;
    if (AGENT_STAGES.includes(d.stage)) {
      moveStage(d, "CV_READY", d.stageSetBy, now);
      d.filterReason = null;
    }
    d.updatedAt = now;
    await writeJob(job);
    await commitProfile(profile, `CV ${name} drafted for job ${d.company} - ${d.title}`, [cvFile.file, job.file]);
    return { variantId: variant.id, created };
  });
}

/** Sets a posting date read from the company's board. The stage is left alone; a board date already stored wins if earlier. */
export async function setPostedFromBoard(profile: string, id: string, postedAt: string) {
  return withProfileLock(profile, async () => {
    const job = await findJob(profile, id);
    if (!job) return false;
    const d = job.data;
    const merged = mergePosted(d, { postedAt, postedAtSource: "board" });
    if (merged.postedAt === (d.postedAt ?? null) && merged.postedAtSource === (d.postedAtSource ?? null)) return true;
    Object.assign(d, merged, { updatedAt: new Date().toISOString() });
    await writeJob(job);
    await commitProfile(profile, `job ${d.company} - ${d.title} posting date set from the company board`, [job.file]);
    return true;
  });
}

export type Reverdict = { id: string; verdict: JobRecord["remoteVerdict"]; note: string };

/**
 * Sets new remote verdicts and re-classifies the jobs the agent placed; a job the person moved keeps its stage.
 * Without `write` it only reports what would change. One commit for the whole batch.
 */
export async function reverdictJobs(profile: string, changes: Reverdict[], write: boolean) {
  const settings = await getSettings(profile);
  return withProfileLock(profile, async () => {
    const now = new Date().toISOString();
    const byId = new Map((await readAllJobs(profile)).map((j) => [j.data.id, j]));
    const out: { id: string; company: string; title: string; fit: number | null; from: string; to: string; stageFrom: JobStage; stageTo: JobStage; kept: boolean }[] = [];
    const files: string[] = [];
    for (const ch of changes) {
      const job = byId.get(ch.id);
      if (!job || job.data.remoteVerdict === ch.verdict) continue;
      const d = job.data;
      const from = d.remoteVerdict;
      const stageFrom = d.stage;
      const c = classify({ ...d, remoteVerdict: ch.verdict }, settings);
      const reclassify = d.stageSetBy === "agent" && AGENT_STAGES.includes(d.stage);
      d.remoteVerdict = ch.verdict;
      d.remoteEvidence = [d.remoteEvidence, `Re-checked ${now.slice(0, 10)}: ${ch.note}`].filter(Boolean).join("\n");
      d.baseMaxUsd = c.baseMaxUsd;
      d.compSource = c.compSource;
      d.needsCheck = PRE_APPLY_STAGES.includes(d.stage) ? c.needsCheck : c.needsCheck.filter((n) => n !== "stale");
      d.updatedAt = now;
      if (reclassify) {
        moveStage(d, c.stage, "agent", now);
        d.filterReason = c.filterReason;
      } else if (d.filterReason?.startsWith("remote:")) {
        d.filterReason = d.stage === "FILTERED_OUT" ? "manual" : null;
      }
      out.push({ id: d.id, company: d.company, title: d.title, fit: d.fitScore ?? null, from, to: ch.verdict, stageFrom, stageTo: d.stage, kept: !reclassify });
      if (write) {
        await writeJob(job);
        files.push(job.file);
      }
    }
    if (write && files.length) await commitProfile(profile, `jobs: ${files.length} remote verdict(s) re-checked`, files);
    return out;
  });
}

// Comp-confirmed first, then fresher postings, then fit, then newest seen.
export async function listJobs(profile: string, filtered: boolean, now: Date = new Date()) {
  const jobs = (await readAllJobs(profile))
    .map(toJob)
    .filter((j) => (j.stage === "FILTERED_OUT") === filtered)
    .sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime());
  if (filtered) return jobs.slice(0, 500);
  return jobs.sort(bestMatchOrder(now));
}

export async function getJob(profile: string, id: string) {
  const file: JobFile | null = await findJob(profile, id);
  if (!file) return null;
  const job = toJob(file);
  const cv = job.variantId ? await findCv(profile, job.variantId) : null;
  return { ...job, variant: cv ? { id: cv.data.id, name: cv.data.name } : null };
}

export async function countFiltered(profile: string) {
  return (await readAllJobs(profile)).filter((j) => j.data.stage === "FILTERED_OUT").length;
}

/**
 * Saves a warm-route check. Drafts with a number the person's record doesn't back are refused before anything is written.
 * Contacts and drafts are replaced; the log stays, and each run's search count is added to the month's ledger.
 */
export async function saveOutreach(profile: string, id: string, put: OutreachPut, now: Date = new Date()) {
  const contactIds = new Set(put.contacts.map((c) => c.id));
  const orphan = put.drafts.find((d) => !contactIds.has(d.contactId));
  if (orphan) return { ok: false as const, status: 400, error: `draft ${orphan.id} names a contact that isn't in contacts` };
  return withProfileLock(profile, async () => {
    let sources: Set<string>;
    try {
      sources = await profileSources(profile);
    } catch (e) {
      return { ok: false as const, status: 500, error: `couldn't read the career record or stories: ${(e as Error).message}` };
    }
    const unbacked = unbackedInDrafts(put.drafts, sources);
    if (unbacked.length) return { ok: false as const, status: 422, unbacked };
    const job = await findJob(profile, id);
    if (!job) return { ok: false as const, status: 404, error: "not found" };
    const d = job.data;
    const prev = d.outreach;
    const searches = [...(prev?.searches ?? [])];
    // Keyed by the run's checkedAt, so a retried save doesn't count the same searches twice.
    if (put.searchesUsed > 0 && !searches.some((s) => s.at === put.checkedAt)) searches.push({ at: put.checkedAt, count: put.searchesUsed });
    d.outreach = {
      checkedAt: put.checkedAt,
      premium: put.premium,
      searches,
      contacts: put.contacts,
      drafts: put.drafts,
      log: prev?.log ?? [],
    };
    d.updatedAt = now.toISOString();
    await writeJob(job);
    await commitProfile(profile, `warm route for ${d.company} - ${d.title}`, [job.file]);
    return { ok: true as const };
  });
}

/** Marks a draft sent or replied (event), or takes a mark back (undo). */
export async function changeOutreachLog(
  profile: string,
  id: string,
  change: { draftId: string; event: "sent" | "replied" } | { undo: string },
  now: Date = new Date(),
) {
  return withProfileLock(profile, async () => {
    const job = await findJob(profile, id);
    const o = job?.data.outreach;
    if (!job || !o) return { status: 404, body: { error: "not found" } };
    const r = "undo" in change ? undoLogEvent(o, change.undo) : addLogEvent(o, change.draftId, change.event, now.toISOString());
    if (!r.ok) return { status: r.reason === "unknown_draft" ? 404 : 409, body: { error: r.reason } };
    const changed = "logged" in r ? r.logged : r.removed;
    // A record made only to hold hand-logged messages goes when its last message is taken back.
    if (!o.checkedAt && o.log.length === 0 && o.contacts.length === 0 && o.drafts.length === 0) job.data.outreach = null;
    if (changed) {
      job.data.updatedAt = now.toISOString();
      await writeJob(job);
      const what = "undo" in change ? "mark taken back" : `marked ${change.event}`;
      await commitProfile(profile, `warm route for ${job.data.company} - ${job.data.title}: ${what}`, [job.file]);
    }
    return { status: 200, body: "logged" in r ? { logged: r.logged } : { removed: r.removed } };
  });
}

/** Logs a message the person sent themselves; a job with no warm route yet gets one with no check date. */
export async function recordSentOutreach(profile: string, id: string, m: SentMessage, now: Date = new Date()) {
  return withProfileLock(profile, async () => {
    const job = await findJob(profile, id);
    if (!job) return { status: 404, body: { error: "not found" } };
    job.data.outreach ??= { searches: [], contacts: [], drafts: [], log: [] };
    const r = recordSent(job.data.outreach, m);
    if (r.logged) {
      job.data.updatedAt = now.toISOString();
      await writeJob(job);
      await commitProfile(profile, `warm route for ${job.data.company} - ${job.data.title}: logged a sent message`, [job.file]);
    }
    return { status: 200, body: r };
  });
}

/** One job's warm route with what the skill and the page need around it: the ask wait, the same company's other asks, the month's totals. */
export async function outreachView(profile: string, id: string, now: Date = new Date()) {
  const all = await readAllJobs(profile);
  const job = all.find((j) => j.data.id === id);
  if (!job) return null;
  const company = job.data.company.toLowerCase();
  const sameCompany = all
    .filter((j) => j.data.id !== id && j.data.company.toLowerCase() === company && j.data.outreach)
    .map((j) => ({ jobId: j.data.id, title: j.data.title, contacts: j.data.outreach!.contacts, log: j.data.outreach!.log }));
  const everyOutreach = all.map((j) => j.data.outreach);
  return {
    outreach: job.data.outreach ?? null,
    askStatus: askStatus(job.data.outreach, now, sameCompany.map((j) => j.log)),
    sameCompany,
    ledger: { searchesThisMonth: searchesThisMonth(everyOutreach, now), notesSentThisMonth: notesSentThisMonth(everyOutreach, now) },
  };
}
