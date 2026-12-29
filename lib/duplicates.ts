import { CandidateStatus, EmailType } from "@/generated/client";
import { DUPLICATE_STAGE } from "@/lib/candidate-dossier";
import { sendCandidateEmail } from "@/lib/email";
import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const DETAIL = "Candidature multiple au même poste : toutes les candidatures de cette personne sont refusées.";

/** Applications from one person to the same job, the new one excluded. Matching ignores letter case. */
export async function findPreviousApplications(jobId: string, email: string) {
  return prisma.candidate.findMany({
    where: { jobId, email: { equals: email.trim(), mode: "insensitive" } },
    select: { id: true },
  });
}

/**
 * Rejects every application of a person who applied twice to a job whose
 * policy makes duplicates eliminatory. An accepted application is left alone.
 */
export async function rejectDuplicateApplications(candidateIds: string[]): Promise<void> {
  const targets = await prisma.candidate.findMany({
    where: { id: { in: candidateIds }, status: { not: CandidateStatus.ACCEPTED } },
    select: { id: true },
  });
  for (const { id } of targets) {
    await prisma.$transaction([
      prisma.candidate.update({ where: { id }, data: { status: CandidateStatus.REJECTED } }),
      prisma.decisionReason.create({ data: { candidateId: id, stage: DUPLICATE_STAGE, detail: DETAIL } }),
      prisma.candidateFlag.create({ data: { candidateId: id, fieldId: "duplicate", detail: DETAIL } }),
    ]);
  }

  const inngestConfigured = process.env.INNGEST_EVENT_KEY || process.env.INNGEST_BASE_URL;
  const delaySetting = await prisma.setting.findUnique({ where: { key: "STATUS_EMAIL_DELAY_HOURS" } });
  const delayHours = delaySetting ? parseInt(delaySetting.value, 10) : 48;
  for (const { id } of targets) {
    if (inngestConfigured) {
      await inngest.send([
        { name: "vekt/candidate.status.updated", data: { candidateId: id } },
        { name: "vekt/candidate.status.email.scheduled", data: { candidateId: id, emailType: EmailType.REJECTED, delayHours } },
      ]).catch((err) => logger.warn({ candidateId: id, err }, "Duplicates: Inngest send error"));
    } else {
      await sendCandidateEmail({ candidateId: id, type: EmailType.REJECTED })
        .catch((err) => logger.warn({ candidateId: id, err }, "Duplicates: rejection email failed"));
    }
  }
  logger.info({ count: targets.length }, "Duplicates: applications rejected");
}
