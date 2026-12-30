import { CandidateStatus } from "@/generated/client";
import { isApplicationClosed } from "@/lib/application-deadline";
import { prisma } from "@/lib/prisma";
import { describeRule } from "@/lib/rule-description";
import { applicationRuleConditionSchema } from "@/lib/application-fields";

export const DUPLICATE_STAGE = "DUPLICATE";
export const CANDIDATE_UPDATE_STAGE = "CANDIDATE_UPDATE";
const BENIN = "Africa/Porto-Novo";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Candidate-facing reasons for a rejection: unmet criteria and duplicate applications. */
export async function candidateRejectionReasons(candidateId: string): Promise<string[]> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      status: true,
      jobId: true,
      decisionReasons: { where: { stage: { in: ["APPLICATION_FORM", DUPLICATE_STAGE] } }, orderBy: { createdAt: "asc" }, select: { stage: true, ruleId: true } },
    },
  });
  if (!candidate || candidate.status !== CandidateStatus.REJECTED || !candidate.jobId) return [];

  const reasons: string[] = [];
  if (candidate.decisionReasons.some((reason) => reason.stage === DUPLICATE_STAGE)) {
    reasons.push("Vous avez déposé plusieurs candidatures pour cette offre : les candidatures multiples sont éliminatoires.");
  }
  const ruleIds = [...new Set(candidate.decisionReasons.flatMap((reason) => reason.stage === "APPLICATION_FORM" && reason.ruleId ? [reason.ruleId] : []))];
  if (ruleIds.length) {
    const [rules, fields] = await Promise.all([
      prisma.applicationRule.findMany({ where: { id: { in: ruleIds } }, orderBy: { order: "asc" } }),
      prisma.applicationField.findMany({ where: { jobId: candidate.jobId }, select: { key: true, label: true, type: true } }),
    ]);
    for (const rule of rules) {
      let conditions = null;
      try {
        const parsed = applicationRuleConditionSchema.array().safeParse(JSON.parse(rule.conditions));
        if (parsed.success) conditions = parsed.data;
      } catch { /* fall back to the label */ }
      reasons.push(conditions
        ? `Critère non rempli : ${describeRule({ mode: rule.mode, conditions }, fields)}.`
        : `Critère non rempli : ${rule.label}.`);
    }
  }
  return reasons.map(capitalize);
}

type DocumentField = { id: string; key: string; label: string; type: string; maxFiles: number | null };
type CompletionInput = {
  status: CandidateStatus;
  job: { isActive: boolean; applicationDeadline: Date | null } | null;
  /** Stored conditions of the criteria that refused the application. */
  failedRules: { conditions: string }[];
  fields: DocumentField[];
  alreadyCompleted: boolean;
};

/**
 * Documents a refused candidate may still provide: only those named by a
 * document criterion that refused the application, once, while the job is open.
 * Answers cannot change, so a refusal on an answer cannot be fixed this way.
 */
export function completableDocuments({ status, job, failedRules, fields, alreadyCompleted }: CompletionInput, now = new Date()): DocumentField[] {
  if (status !== CandidateStatus.REJECTED || alreadyCompleted) return [];
  if (!job || !job.isActive || isApplicationClosed(job.applicationDeadline, now)) return [];
  const keys = new Set<string>();
  for (const rule of failedRules) {
    try {
      const parsed = applicationRuleConditionSchema.array().safeParse(JSON.parse(rule.conditions));
      if (parsed.success) for (const condition of parsed.data) keys.add(condition.fieldKey);
    } catch { /* unreadable rule: nothing to complete */ }
  }
  return fields.filter((field) => keys.has(field.key) && (field.type === "FILE" || field.type === "FILES"));
}

export async function documentsToComplete(candidateId: string, now = new Date()): Promise<DocumentField[]> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      status: true,
      job: { select: { isActive: true, applicationDeadline: true, applicationFields: { orderBy: { order: "asc" }, select: { id: true, key: true, label: true, type: true, maxFiles: true } } } },
      decisionReasons: { select: { stage: true, ruleId: true } },
    },
  });
  if (!candidate || candidate.status !== CandidateStatus.REJECTED) return [];
  const ruleIds = candidate.decisionReasons.flatMap((reason) => reason.stage === "APPLICATION_FORM" && reason.ruleId ? [reason.ruleId] : []);
  const failedRules = ruleIds.length ? await prisma.applicationRule.findMany({ where: { id: { in: ruleIds } }, select: { conditions: true } }) : [];
  return completableDocuments({
    status: candidate.status,
    job: candidate.job,
    failedRules,
    fields: candidate.job?.applicationFields ?? [],
    alreadyCompleted: candidate.decisionReasons.some((reason) => reason.stage === CANDIDATE_UPDATE_STAGE),
  }, now);
}

export function formatBeninDateTime(date: Date): string {
  const day = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: BENIN });
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: BENIN });
  return `${day} à ${time.replace(":", " h ")}`;
}

export function formatBeninDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: BENIN });
}

/** Builds the interview instant from a Benin local date (YYYY-MM-DD) and time (HH:MM). */
export function beninDateTime(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const value = new Date(`${date}T${time}:00+01:00`);
  return Number.isNaN(value.getTime()) ? null : value;
}

export function isPast(date: Date, now = new Date()): boolean {
  return date.getTime() < now.getTime();
}
