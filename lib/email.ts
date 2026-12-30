import { EmailType } from "@/generated/client";
import { getCompanyName } from "@/lib/brand";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { createStatusToken, createUnsubscribeToken } from "@/lib/public-tokens";
import { getMailer } from "@/lib/mailer";
import { candidateRejectionReasons, documentsToComplete, formatBeninDateTime } from "@/lib/candidate-dossier";
import { DEFAULT_EMAIL_TEMPLATES } from "@/scripts/email-templates";

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

function reasonsBlock(reasons: string[], statusPageUrl: string, documents: string[]): string {
  if (!reasons.length) return "";
  const items = reasons.map((reason) => `<li style="margin:0 0 6px;">${escapeHtml(reason)}</li>`).join("");
  return `    <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:16px 20px;margin:0 0 24px;">
      <p style="font-size:14px;font-weight:600;color:#111827;margin:0 0 8px;">Motif${reasons.length > 1 ? "s" : ""} du refus</p>
      <ul style="font-size:14px;color:#374151;line-height:1.5;margin:0;padding-left:20px;">${items}</ul>
${documents.length ? `      <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:12px 0 0;">Vous pouvez nous envoyer ${documents.length > 1 ? "les documents" : "le document"} « ${documents.map(escapeHtml).join(" », « ")} » depuis <a href="${statusPageUrl}" style="color:#0f172a;">votre page de suivi</a> tant que l’offre est ouverte. Votre dossier sera alors réexaminé.</p>
` : ""}    </div>
`;
}

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

export function getStatusPageUrl(candidateId: string): string {
  return `${APP_URL}/status/${createStatusToken(candidateId)}`;
}

export function getUnsubscribeUrl(candidateId: string): string {
  return `${APP_URL}/api/unsubscribe?token=${createUnsubscribeToken(candidateId)}`;
}

interface SendEmailOptions {
  candidateId: string;
  type: EmailType;
}

/**
 * Sends a transactional email to a candidate based on the stored template for `type`.
 *
 * Respects `emailOptOut`, except for DATA_RETENTION_WARNING (legal obligation)
 * and INTERVIEW (a direct invitation from the recruiter).
 *
 * Throws on send failure so Inngest can retry the step.
 */
export async function sendCandidateEmail({ candidateId, type }: SendEmailOptions): Promise<void> {
  const sendMail = getMailer();
  if (!sendMail) {
    logger.warn({ candidateId, type }, "Email: neither SMTP_HOST nor RESEND_API_KEY set, skipping");
    return;
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    include: { job: true, interview: true },
  });

  if (!candidate) {
    logger.warn({ candidateId, type }, "Email: candidate not found, skipping");
    return;
  }

  // The retention notice is a legal obligation and an interview invitation is a direct
  // message from the recruiter: both reach candidates who turned notifications off.
  if (candidate.emailOptOut && type !== EmailType.DATA_RETENTION_WARNING && type !== EmailType.INTERVIEW) {
    logger.info({ candidateId, type }, "Email: candidate opted out, skipping");
    return;
  }

  // A type added after the first deployment may not be seeded yet: use the built-in text.
  const template = await prisma.emailTemplate.findUnique({ where: { type } })
    ?? DEFAULT_EMAIL_TEMPLATES.find((entry) => entry.type === type) ?? null;
  if (!template) {
    logger.warn({ candidateId, type }, "Email: no template configured, skipping");
    return;
  }

  const retentionSetting = await prisma.setting.findUnique({ where: { key: "RETENTION_DAYS" } });
  const companyName = await getCompanyName();
  const retentionDays = retentionSetting ? parseInt(retentionSetting.value, 10) : 90;
  const retentionDate = new Date(candidate.appliedAt);
  retentionDate.setDate(retentionDate.getDate() + retentionDays);

  const statusPageUrl = getStatusPageUrl(candidateId);
  const rejectionReasons = type === EmailType.REJECTED
    ? reasonsBlock(await candidateRejectionReasons(candidateId), statusPageUrl, (await documentsToComplete(candidateId)).map((field) => field.label))
    : "";
  const interview = candidate.interview;
  const vars: Record<string, string> = {
    candidateName: candidate.name,
    jobTitle: candidate.job?.title ?? "Candidature spontanée",
    companyName,
    statusPageUrl,
    rejectionReasons,
    interviewDate: interview ? formatBeninDateTime(interview.scheduledAt) : "",
    interviewLocation: interview ? escapeHtml(interview.location) : "",
    interviewDetails: interview?.details ? escapeHtml(interview.details).replace(/\n/g, "<br>") : "",
    retentionDate: retentionDate.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };

  const subject = interpolate(template.subject, vars);
  let renderedBody = interpolate(template.body, vars).replace(/<p[^>]*>\s*<\/p>\s*/g, "");
  // Templates edited before reasons existed have no placeholder: insert them above the button.
  if (rejectionReasons && !template.body.includes("{{rejectionReasons}}")) {
    const anchor = renderedBody.indexOf('<div style="text-align:center');
    renderedBody = anchor >= 0
      ? renderedBody.slice(0, anchor) + rejectionReasons + renderedBody.slice(anchor)
      : renderedBody + rejectionReasons;
  }

  const unsubscribeFooter = `<p style="font-size:11px;color:#9ca3af;margin-top:24px;text-align:center;">
    Vous recevez cet e-mail parce que vous avez postulé via ${escapeHtml(companyName)}.<br>
    <a href="${getUnsubscribeUrl(candidateId)}" style="color:#9ca3af;">Se désabonner</a> des notifications liées à votre candidature.
  </p>`;

  const html = `${renderedBody}${unsubscribeFooter}`;

  try {
    const messageId = await sendMail({ to: candidate.email, subject, html });

    await prisma.emailLog.create({
      data: { candidateId, type, resendId: messageId },
    });

    logger.info({ candidateId, type, messageId }, "Email: sent");
  } catch (err) {
    logger.error({ candidateId, type, err }, "Email: send failed");
    throw err; // Re-throw so Inngest retries the step
  }
}
