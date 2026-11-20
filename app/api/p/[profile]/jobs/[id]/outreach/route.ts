import { NextResponse } from "next/server";
import { outreachEventSchema, outreachPutSchema, outreachUndoSchema } from "@/lib/jobs/schema";
import { changeOutreachLog, outreachView, saveOutreach } from "@/lib/jobs/repo";

import { apiProfile, noProfile, type ProfileParams } from "@/lib/http";

type Ctx = ProfileParams<{ id: string }>;

// GET → { outreach, askStatus, sameCompany, ledger }
export async function GET(_req: Request, { params }: Ctx) {
  const { id, profile: slug } = await params;
  const profile = await apiProfile(slug);
  if (!profile) return noProfile();
  const view = await outreachView(profile, id);
  if (!view) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(view);
}

// PUT { checkedAt, premium, searchesUsed, contacts, drafts } — the warm-route skill's save. 422 lists unbacked numbers.
export async function PUT(req: Request, { params }: Ctx) {
  const { id, profile: slug } = await params;
  const profile = await apiProfile(slug);
  if (!profile) return noProfile();
  const parsed = outreachPutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid warm route", detail: parsed.error.issues }, { status: 400 });
  const r = await saveOutreach(profile, id, parsed.data);
  if (r.ok) return NextResponse.json({ ok: true });
  if ("unbacked" in r) return NextResponse.json({ error: "numbers not in the career record or a story", unbacked: r.unbacked }, { status: r.status });
  return NextResponse.json({ error: r.error }, { status: r.status });
}

// POST { draftId, event: "sent" | "replied" } — the person's mark from the job page.
export async function POST(req: Request, { params }: Ctx) {
  const { id, profile: slug } = await params;
  const profile = await apiProfile(slug);
  if (!profile) return noProfile();
  const parsed = outreachEventSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid mark", detail: parsed.error.issues }, { status: 400 });
  const r = await changeOutreachLog(profile, id, parsed.data);
  return NextResponse.json(r.body, { status: r.status });
}

// DELETE { logId } — takes a mark back.
export async function DELETE(req: Request, { params }: Ctx) {
  const { id, profile: slug } = await params;
  const profile = await apiProfile(slug);
  if (!profile) return noProfile();
  const parsed = outreachUndoSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid undo", detail: parsed.error.issues }, { status: 400 });
  const r = await changeOutreachLog(profile, id, { undo: parsed.data.logId });
  return NextResponse.json(r.body, { status: r.status });
}
