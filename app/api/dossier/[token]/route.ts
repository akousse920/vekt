import { CandidateStatus } from "@/generated/client";
import { applicationFilePaths } from "@/lib/application-file-paths";
import { CANDIDATE_UPDATE_STAGE, documentsToComplete, formatBeninDateTime } from "@/lib/candidate-dossier";
import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { verifyStatusToken } from "@/lib/public-tokens";
import { consumeRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import path from "path";

const UPLOADS_DIR = path.join(process.cwd(), "private", "uploads");
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const isPdf = (file: File) => file.type === "application/pdf" && file.size > 0 && file.size <= MAX_FILE_SIZE;
const storedFile = (publicPath: string) => path.join(UPLOADS_DIR, path.basename(publicPath));

/**
 * Lets a candidate refused by a document criterion send the missing documents
 * once, from the private status link. The dossier then goes back to human
 * review and its pending refusal e-mail is cancelled.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const candidateId = verifyStatusToken(token);
  if (!candidateId) return NextResponse.json({ error: "Lien invalide." }, { status: 404 });

  const limit = consumeRateLimit("dossier-update", candidateId, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const documents = await documentsToComplete(candidateId);
  if (!documents.length) return NextResponse.json({ error: "Ce dossier ne peut pas être complété." }, { status: 403 });

  const formData = await req.formData();
  const replacements: { field: (typeof documents)[number]; files: File[] }[] = [];
  for (const field of documents) {
    const files = formData.getAll(`field:${field.id}`).filter((item): item is File => item instanceof File && item.size > 0);
    const max = field.type === "FILE" ? 1 : field.maxFiles ?? 5;
    if (!files.length) return NextResponse.json({ error: `Ajoutez « ${field.label} ».` }, { status: 400 });
    if (files.length > max || files.some((file) => !isPdf(file))) {
      return NextResponse.json({ error: `« ${field.label} » : ${max} PDF maximum, 5 Mo chacun.` }, { status: 400 });
    }
    replacements.push({ field, files });
  }
  if (replacements.flatMap((item) => item.files).reduce((sum, file) => sum + file.size, 0) > 25 * 1024 * 1024) {
    return NextResponse.json({ error: "Les documents dépassent 25 Mo au total." }, { status: 413 });
  }

  const previous = await prisma.applicationAnswer.findMany({
    where: { candidateId, fieldId: { in: documents.map((field) => field.id) } },
    select: { fieldId: true, value: true },
  });

  await mkdir(UPLOADS_DIR, { recursive: true });
  const written: string[] = [];
  const oldFiles: string[] = [];
  try {
    const answerUpdates: { fieldId: string; value: string }[] = [];
    for (const { field, files } of replacements) {
      const paths: string[] = [];
      for (const file of files) {
        const name = `${randomUUID()}.pdf`;
        const target = path.join(UPLOADS_DIR, name);
        await writeFile(target, Buffer.from(await file.arrayBuffer()));
        written.push(target);
        paths.push(`/api/application-files/${name}`);
      }
      answerUpdates.push({ fieldId: field.id, value: field.type === "FILE" ? paths[0] : JSON.stringify(paths) });
      const old = previous.find((answer) => answer.fieldId === field.id);
      if (old) oldFiles.push(...applicationFilePaths(old.value, field.type));
    }

    const detail = `Dossier complété par le candidat le ${formatBeninDateTime(new Date())} : ${documents.map((field) => field.label).join(", ")}. À réexaminer.`;
    await prisma.$transaction([
      prisma.candidate.update({ where: { id: candidateId }, data: { status: CandidateStatus.NEEDS_REVIEW } }),
      ...answerUpdates.map((update) => prisma.applicationAnswer.upsert({
        where: { candidateId_fieldId: { candidateId, fieldId: update.fieldId } },
        create: { candidateId, ...update },
        update: { value: update.value },
      })),
      prisma.candidateFlag.create({ data: { candidateId, fieldId: "candidate-update", detail } }),
      prisma.decisionReason.create({ data: { candidateId, stage: CANDIDATE_UPDATE_STAGE, detail } }),
    ]);
  } catch (err) {
    await Promise.allSettled(written.map((file) => unlink(file)));
    logger.error({ candidateId, err }, "Dossier: update failed");
    return NextResponse.json({ error: "Enregistrement impossible. Réessayez." }, { status: 500 });
  }

  // Replaced documents are removed so no stale copy of personal data stays on disk.
  await Promise.allSettled(oldFiles.map((file) => unlink(storedFile(file))));
  if (process.env.INNGEST_EVENT_KEY || process.env.INNGEST_BASE_URL) {
    await inngest.send({ name: "vekt/candidate.status.updated", data: { candidateId } })
      .catch((err) => logger.warn({ candidateId, err }, "Dossier: Inngest send error"));
  }
  logger.info({ candidateId, documents: documents.length }, "Dossier: documents sent by the candidate");
  return NextResponse.json({ ok: true });
}
