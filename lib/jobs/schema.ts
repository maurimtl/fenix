import { z } from "zod";
import { outreachContactSchema, outreachDraftSchema, OUTREACH_CHANNELS, OUTREACH_EVENTS, OUTREACH_RELATIONS } from "@/lib/store/schemas";
import { FX_TO_USD } from "./config";
import { CLOSED_REASONS, POSTED_SOURCES } from "@/lib/store/schemas";

const text = (max: number) => z.string().trim().min(1).max(max);
const amount = z.number().int().positive().max(10_000_000);

export const jobInputSchema = z
  .object({
    source: text(40),
    sourceJobId: text(200),
    url: z.url().max(2000),
    companyUrl: z.url().max(2000).nullish(),
    company: text(200),
    title: text(300),
    locationText: text(300).nullish(),

    compMin: amount.nullish(),
    compMax: amount.nullish(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((c) => c in FX_TO_USD, { message: `currency must be one of ${Object.keys(FX_TO_USD).join(", ")}` })
      .nullish(),
    compSource: z.enum(["posting", "company_site", "estimate", "unknown"]),
    compEvidence: text(2000).nullish(),

    // "canada_ok" is the old spelling, still accepted from callers and stored as "country_ok".
    remoteVerdict: z
      .enum(["country_ok", "canada_ok", "sponsorship_offered", "home_onsite", "exception_ok", "us_only", "onsite", "unclear"])
      .transform((v) => (v === "canada_ok" ? "country_ok" : v)),
    remoteEvidence: text(2000).nullish(),
    remoteEvidenceUrl: z.url().max(2000).nullish(),

    jdText: text(60_000).nullish(),
    fitScore: z.number().int().min(0).max(100).nullish(),
    whyGood: text(4000).nullish(),
    redFlags: text(4000).nullish(),
    /** What the role owns, who it reports to and the must-haves, one point per line. */
    jdSummary: text(1500).nullish(),
    /** "md" when jdText is light Markdown (headings, bullets); absent for plain text. */
    jdFormat: z.enum(["md"]).nullish(),
    easyApply: z.boolean().nullish(),
    applicants: z.number().int().min(0).nullish(),

    /** When the posting went up, and whether the company's board or the listing's "N days ago" said so. */
    postedAt: z.iso.datetime({ offset: true }).nullish(),
    postedAtSource: z.enum(POSTED_SOURCES).nullish(),
    reposted: z.boolean().nullish(),

    /** Where the role was first seen when that was not the posting, e.g. the "we're hiring" post that linked to it. */
    foundVia: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
  })
  .refine((j) => (j.postedAt == null) === (j.postedAtSource == null), {
    message: "postedAt and postedAtSource go together",
    path: ["postedAt"],
  })
  .refine((j) => j.postedAt == null || new Date(j.postedAt).getTime() <= Date.now() + 2 * 86_400_000, {
    message: "postedAt is in the future",
    path: ["postedAt"],
  })
  .refine((j) => j.compMin == null || j.compMax == null || j.compMin <= j.compMax, {
    message: "compMin must be <= compMax",
    path: ["compMin"],
  })
  // Ids are matched exactly when deduping, so they must be the board's own id (no company prefix).
  .refine((j) => !(j.source in BOARD_ID) || BOARD_ID[j.source].test(j.sourceJobId), {
    message: "sourceJobId must be the board's own id: digits for linkedin and greenhouse, a UUID for ashby and lever",
    path: ["sourceJobId"],
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOARD_ID: Record<string, RegExp> = { linkedin: /^\d+$/, greenhouse: /^\d+$/, ashby: UUID, lever: UUID };

export type JobInput = z.infer<typeof jobInputSchema>;

export const STAGES = [
  "FOUND",
  "SHORTLISTED",
  "CV_READY",
  "APPLIED",
  "INTERVIEWING",
  "OFFER",
  "CLOSED",
  "FILTERED_OUT",
] as const;

export const jobPatchSchema = z
  .object({
    stage: z.enum(STAGES).optional(),
    closedReason: z.enum(CLOSED_REASONS).optional(),
    notes: z.string().max(10_000).nullable().optional(),
    /** Both together; null clears the flag (the posting came back). */
    postingClosedAt: z.iso.datetime().nullable().optional(),
    postingClosedEvidence: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .refine((p) => p.stage !== undefined || p.notes !== undefined || p.postingClosedAt !== undefined, { message: "nothing to update" })
  .refine((p) => p.stage !== "CLOSED" || p.closedReason !== undefined, {
    message: "closing a job needs a closedReason (rejected, passed, low_fit, fell_off, posting_closed or no_response)",
    path: ["closedReason"],
  })
  .refine((p) => p.closedReason === undefined || p.stage === "CLOSED", {
    message: "closedReason goes with stage CLOSED",
    path: ["closedReason"],
  })
  .refine((p) => (p.postingClosedAt == null) === (p.postingClosedEvidence == null), {
    message: "postingClosedAt and postingClosedEvidence go together",
  });

export const answersPutSchema = z.object({
  answers: z
    .array(z.object({ question: z.string().trim().min(1).max(500), answer: z.string().max(5_000) }))
    .min(1)
    .max(100),
});

/** What the warm-route skill saves for one job: it replaces contacts and drafts; the log is the person's and is kept. */
export const outreachPutSchema = z.object({
  checkedAt: z.iso.datetime(),
  premium: z.boolean().nullable(),
  searchesUsed: z.number().int().min(0).max(10),
  contacts: z.array(outreachContactSchema).max(20),
  drafts: z.array(outreachDraftSchema).max(10),
});
export type OutreachPut = z.infer<typeof outreachPutSchema>;

export const outreachEventSchema = z.object({ draftId: z.string().min(1).max(500), event: z.enum(OUTREACH_EVENTS) });
/** A message the person wrote and sent themselves, logged by hand. */
export const outreachSentSchema = z.object({
  sent: z.object({
    name: z.string().trim().min(1).max(200),
    title: z.string().trim().max(300).nullish(),
    linkedinUrl: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
    xUrl: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
    email: z.string().trim().max(320).nullish(),
    relation: z.enum(OUTREACH_RELATIONS),
    channel: z.enum(OUTREACH_CHANNELS),
    text: z.string().trim().min(1).max(5000),
    at: z.iso.datetime(),
  }),
});
export const outreachUndoSchema = z.object({ logId: z.string().min(1).max(600) });
