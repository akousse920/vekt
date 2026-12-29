import { CandidateStatus } from "@/generated/client";
import { isApplicationClosed } from "@/lib/application-deadline";
import { prisma } from "@/lib/prisma";
import { describeRule } from "@/lib/rule-description";
import { applicationRuleConditionSchema } from "@/lib/application-fields";

export const DUPLICATE_STAGE = "DUPLICATE";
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

type DossierState = { status: CandidateStatus; job: { isActive: boolean; applicationDeadline: Date | null } | null; rejectedAsDuplicate?: boolean };

/** A candidate may replace their documents until the job closes, except once accepted or rejected as a duplicate. */
export function canCompleteDossier({ status, job, rejectedAsDuplicate }: DossierState, now = new Date()): boolean {
  if (!job || !job.isActive || isApplicationClosed(job.applicationDeadline, now)) return false;
  if (rejectedAsDuplicate) return false;
  return status === CandidateStatus.NEEDS_REVIEW || status === CandidateStatus.SHORTLISTED || status === CandidateStatus.REJECTED;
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
