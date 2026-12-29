import { CandidateStatus, EmailType } from "@/generated/client";
import { auth } from "@/lib/auth";
import { beninDateTime } from "@/lib/candidate-dossier";
import { recruiterVisibleCandidateWhere } from "@/lib/candidate-access";
import { sendCandidateEmail } from "@/lib/email";
import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const interviewSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  location: z.string().trim().min(1, "Indiquez le lieu de l’entretien.").max(300),
  details: z.string().trim().max(1000).optional(),
});

/** Schedules (or reschedules) the interview and e-mails the invitation right away. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const isAdmin = (session.user as { role?: string }).role === "ADMIN";
  const { id } = await params;

  const parsed = interviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const scheduledAt = beninDateTime(parsed.data.date, parsed.data.time);
  if (!scheduledAt) return NextResponse.json({ error: "Date ou heure invalide." }, { status: 400 });
  if (scheduledAt.getTime() < Date.now()) return NextResponse.json({ error: "La date de l’entretien est déjà passée." }, { status: 400 });

  const candidate = await prisma.candidate.findFirst({
    where: recruiterVisibleCandidateWhere(session.user?.id, isAdmin, { id }),
    select: { id: true, status: true },
  });
  if (!candidate) return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  if (candidate.status === CandidateStatus.APPLIED || candidate.status === CandidateStatus.ANALYZING) {
    return NextResponse.json({ error: "La candidature est encore en cours de traitement." }, { status: 409 });
  }

  const data = { scheduledAt, location: parsed.data.location, details: parsed.data.details || null };
  await prisma.$transaction([
    prisma.interview.upsert({ where: { candidateId: id }, create: { candidateId: id, ...data }, update: data }),
    // Inviting a refused or pending candidate brings them back into the shortlist.
    prisma.candidate.update({
      where: { id },
      data: { status: candidate.status === CandidateStatus.ACCEPTED ? CandidateStatus.ACCEPTED : CandidateStatus.SHORTLISTED },
    }),
  ]);

  // Cancels any decision e-mail still waiting (a scheduled refusal, for instance).
  if (process.env.INNGEST_EVENT_KEY || process.env.INNGEST_BASE_URL) {
    await inngest.send({ name: "vekt/candidate.status.updated", data: { candidateId: id } })
      .catch((err) => logger.warn({ candidateId: id, err }, "API: Inngest send error"));
  }

  try {
    await sendCandidateEmail({ candidateId: id, type: EmailType.INTERVIEW });
  } catch (err) {
    logger.error({ candidateId: id, err }, "API: interview email failed");
    return NextResponse.json({ error: "Entretien enregistré, mais l’e-mail n’a pas pu partir. Réessayez." }, { status: 502 });
  }
  logger.info({ candidateId: id, reviewerId: session.user?.email }, "API: interview scheduled");
  return NextResponse.json({ ok: true });
}
