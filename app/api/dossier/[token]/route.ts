import { CandidateStatus } from "@/generated/client";
import { applicationFilePaths } from "@/lib/application-file-paths";
import { canCompleteDossier, DUPLICATE_STAGE, formatBeninDateTime } from "@/lib/candidate-dossier";
import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { verifyStatusToken } from "@/lib/public-tokens";
import { consumeRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { extractText } from "unpdf";

const UPLOADS_DIR = path.join(process.cwd(), "private", "uploads");
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const isPdf = (file: File) => file.type === "application/pdf" && file.size > 0 && file.size <= MAX_FILE_SIZE;
const storedFile = (publicPath: string) => path.join(UPLOADS_DIR, path.basename(publicPath));

/**
 * Lets a candidate replace their CV and attached documents from the private
 * status link. Answers to questions cannot change. A refused dossier goes back
 * to human review and its pending refusal e-mail is cancelled.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const candidateId = verifyStatusToken(token);
  if (!candidateId) return NextResponse.json({ error: "Lien invalide." }, { status: 404 });

  const limit = consumeRateLimit("dossier-update", candidateId, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Trop de modifications. Réessayez plus tard." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true, status: true, resumePath: true,
      job: { select: { isActive: true, applicationDeadline: true, applicationFields: { where: { type: { in: ["FILE", "FILES"] } }, select: { id: true, label: true, type: true, maxFiles: true } } } },
      applicationAnswers: { select: { fieldId: true, value: true } },
      decisionReasons: { where: { stage: DUPLICATE_STAGE }, select: { id: true } },
    },
  });
  if (!candidate) return NextResponse.json({ error: "Lien invalide." }, { status: 404 });
  if (!canCompleteDossier({ status: candidate.status, job: candidate.job, rejectedAsDuplicate: candidate.decisionReasons.length > 0 })) {
    return NextResponse.json({ error: "Ce dossier ne peut plus être modifié." }, { status: 403 });
  }

  const formData = await req.formData();
  const resume = formData.get("resume");
  const newResume = resume instanceof File && resume.size > 0 ? resume : null;
  if (newResume && !isPdf(newResume)) return NextResponse.json({ error: "Le CV doit être un PDF de 5 Mo maximum." }, { status: 400 });

  const replacements: { field: { id: string; label: string; type: string }; files: File[] }[] = [];
  for (const field of candidate.job?.applicationFields ?? []) {
    const files = formData.getAll(`field:${field.id}`).filter((item): item is File => item instanceof File && item.size > 0);
    if (!files.length) continue;
    const max = field.type === "FILE" ? 1 : field.maxFiles ?? 5;
    if (files.length > max || files.some((file) => !isPdf(file))) {
      return NextResponse.json({ error: `« ${field.label} » : ${max} PDF maximum, 5 Mo chacun.` }, { status: 400 });
    }
    replacements.push({ field, files });
  }
  if (!newResume && !replacements.length) return NextResponse.json({ error: "Ajoutez au moins un document." }, { status: 400 });
  const total = [newResume, ...replacements.flatMap((item) => item.files)].reduce((sum, file) => sum + (file?.size ?? 0), 0);
  if (total > 25 * 1024 * 1024) return NextResponse.json({ error: "Les documents dépassent 25 Mo au total." }, { status: 413 });

  await mkdir(UPLOADS_DIR, { recursive: true });
  const written: string[] = [];
  const save = async (file: File, prefix: string) => {
    const name = `${randomUUID()}.pdf`;
    const target = path.join(UPLOADS_DIR, name);
    await writeFile(target, Buffer.from(await file.arrayBuffer()));
    written.push(target);
    return `${prefix}/${name}`;
  };

  const oldFiles: string[] = [];
  const changed: string[] = [];
  try {
    let resumeUpdate: { resumePath: string; resumeText: string } | null = null;
    if (newResume) {
      const bytes = new Uint8Array(await newResume.arrayBuffer());
      let resumeText = "";
      try {
        const { text } = await extractText(bytes, { mergePages: true });
        resumeText = Array.isArray(text) ? text.join("\n") : (text ?? "");
      } catch (err) {
        logger.warn({ candidateId, err }, "Dossier: PDF text extraction failed");
      }
      resumeUpdate = { resumePath: await save(newResume, "/api/uploads"), resumeText };
      oldFiles.push(candidate.resumePath);
      changed.push("CV");
    }
    const answerUpdates: { fieldId: string; value: string }[] = [];
    for (const { field, files } of replacements) {
      const paths = [];
      for (const file of files) paths.push(await save(file, "/api/application-files"));
      answerUpdates.push({ fieldId: field.id, value: field.type === "FILE" ? paths[0] : JSON.stringify(paths) });
      const previous = candidate.applicationAnswers.find((answer) => answer.fieldId === field.id);
      if (previous) oldFiles.push(...applicationFilePaths(previous.value, field.type));
      changed.push(field.label);
    }

    const detail = `Dossier complété par le candidat le ${formatBeninDateTime(new Date())} : ${changed.join(", ")}. À réexaminer.`;
    await prisma.$transaction([
      prisma.candidate.update({
        where: { id: candidateId },
        data: {
          ...(resumeUpdate ?? {}),
          ...(candidate.status === CandidateStatus.REJECTED ? { status: CandidateStatus.NEEDS_REVIEW } : {}),
        },
      }),
      ...answerUpdates.map((update) => prisma.applicationAnswer.upsert({
        where: { candidateId_fieldId: { candidateId, fieldId: update.fieldId } },
        create: { candidateId, ...update },
        update: { value: update.value },
      })),
      prisma.candidateFlag.create({ data: { candidateId, fieldId: "candidate-update", detail } }),
      prisma.decisionReason.create({ data: { candidateId, stage: "CANDIDATE_UPDATE", detail } }),
    ]);
  } catch (err) {
    await Promise.allSettled(written.map((file) => unlink(file)));
    logger.error({ candidateId, err }, "Dossier: update failed");
    return NextResponse.json({ error: "Enregistrement impossible. Réessayez." }, { status: 500 });
  }

  // Old documents are replaced: remove them so no stale copy of personal data stays on disk.
  await Promise.allSettled(oldFiles.map((file) => unlink(storedFile(file))));
  if (candidate.status === CandidateStatus.REJECTED && (process.env.INNGEST_EVENT_KEY || process.env.INNGEST_BASE_URL)) {
    await inngest.send({ name: "vekt/candidate.status.updated", data: { candidateId } })
      .catch((err) => logger.warn({ candidateId, err }, "Dossier: Inngest send error"));
  }
  logger.info({ candidateId, changed: changed.length }, "Dossier: documents replaced by the candidate");
  return NextResponse.json({ ok: true, reopened: candidate.status === CandidateStatus.REJECTED });
}
