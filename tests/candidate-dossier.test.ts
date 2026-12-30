import assert from "node:assert/strict";
import test from "node:test";
import { describeRule } from "../lib/rule-description";
import { createTestDatabase } from "./test-database";

// lib/candidate-dossier opens the database on import: load it only once DATABASE_URL is set.
const dossier = () => import("../lib/candidate-dossier");

test("rejection reasons and duplicate applications", async (t) => {
  const testDb = await createTestDatabase();
  if (!testDb) return t.skip("PostgreSQL de test injoignable (TEST_DATABASE_URL)");
  try {
    process.env.DATABASE_URL = testDb.url;
    delete process.env.INNGEST_EVENT_KEY;
    delete process.env.INNGEST_BASE_URL;
    delete process.env.SMTP_HOST;
    delete process.env.RESEND_API_KEY;
    const { prisma } = await import("../lib/prisma");
    const { candidateRejectionReasons } = await import("../lib/candidate-dossier");
    const { findPreviousApplications, rejectDuplicateApplications } = await import("../lib/duplicates");

    const job = await prisma.job.create({ data: { slug: "dossier-test", title: "Magasinier", description: "Stock" } });
    await prisma.applicationField.create({ data: { jobId: job.id, key: "experience", label: "Années d’expérience", type: "NUMBER" } });
    const rule = await prisma.applicationRule.create({
      data: { jobId: job.id, key: "exp", label: "Expérience", conditions: JSON.stringify([{ fieldKey: "experience", operator: "GTE", value: 2 }]) },
    });
    const refused = await prisma.candidate.create({
      data: { name: "Ada", email: "Ada@Example.test", resumePath: "/api/uploads/a.pdf", jobId: job.id, status: "REJECTED",
        decisionReasons: { create: { stage: "APPLICATION_FORM", ruleId: rule.id, detail: "x" } } },
    });
    assert.deepEqual(await candidateRejectionReasons(refused.id), ["Critère non rempli : la réponse à « Années d’expérience » est d’au moins 2."]);

    // Same person, different letter case: recognised as a duplicate.
    const previous = await findPreviousApplications(job.id, "ada@example.test ");
    assert.deepEqual(previous.map((candidate) => candidate.id), [refused.id]);

    const accepted = await prisma.candidate.create({ data: { name: "Ada", email: "ada@example.test", resumePath: "/api/uploads/b.pdf", jobId: job.id, status: "ACCEPTED" } });
    const second = await prisma.candidate.create({ data: { name: "Ada", email: "ada@example.test", resumePath: "/api/uploads/c.pdf", jobId: job.id, status: "APPLIED" } });
    await rejectDuplicateApplications([refused.id, accepted.id, second.id]);
    assert.equal((await prisma.candidate.findUniqueOrThrow({ where: { id: second.id } })).status, "REJECTED");
    assert.equal((await prisma.candidate.findUniqueOrThrow({ where: { id: accepted.id } })).status, "ACCEPTED");
    assert.ok((await candidateRejectionReasons(second.id))[0].startsWith("Vous avez déposé plusieurs candidatures"));
    await prisma.$disconnect();
  } finally {
    await testDb.drop();
  }
});

test("interview times are entered and shown in Benin time", async () => {
  const { beninDateTime, formatBeninDateTime } = await dossier();
  const date = beninDateTime("2027-01-12", "10:00");
  assert.equal(date?.toISOString(), "2027-01-12T09:00:00.000Z");
  assert.equal(formatBeninDateTime(date!), "mardi 12 janvier 2027 à 10 h 00");
  assert.equal(beninDateTime("12/01/2027", "10:00"), null);
});

test("criteria are described in plain French for candidates", () => {
  const fields = [{ key: "experience", label: "Années d’expérience", type: "NUMBER" }, { key: "diplome", label: "Diplôme", type: "FILE" }];
  assert.equal(describeRule({ mode: "ALL", conditions: [{ fieldKey: "experience", operator: "GTE", value: 2 }] }, fields), "la réponse à « Années d’expérience » est d’au moins 2");
  assert.equal(describeRule({ mode: "ALL", conditions: [{ fieldKey: "diplome", operator: "PRESENT" }] }, fields), "le document « Diplôme » est fourni");
});

test("only documents named by a failed document criterion can be sent, once, while the job is open", async () => {
  const { completableDocuments } = await dossier();
  const job = { isActive: true, applicationDeadline: new Date("2027-02-01T00:00:00Z") };
  const now = new Date("2027-01-15T00:00:00Z");
  const fields = [
    { id: "f1", key: "diplome", label: "Copie du diplôme", type: "FILE", maxFiles: null },
    { id: "f2", key: "experience", label: "Années d’expérience", type: "NUMBER", maxFiles: null },
    { id: "f3", key: "attestations", label: "Attestations", type: "FILES", maxFiles: 3 },
  ];
  const documentRule = { conditions: JSON.stringify([{ fieldKey: "diplome", operator: "PRESENT" }]) };
  const answerRule = { conditions: JSON.stringify([{ fieldKey: "experience", operator: "GTE", value: 2 }]) };
  const base = { status: "REJECTED" as const, job, fields, alreadyCompleted: false };
  assert.deepEqual(completableDocuments({ ...base, failedRules: [documentRule] }, now).map((f) => f.id), ["f1"]);
  // A refusal on an answer cannot be fixed by sending documents.
  assert.deepEqual(completableDocuments({ ...base, failedRules: [answerRule] }, now), []);
  assert.deepEqual(completableDocuments({ ...base, failedRules: [documentRule], alreadyCompleted: true }, now), []);
  assert.deepEqual(completableDocuments({ ...base, status: "NEEDS_REVIEW", failedRules: [documentRule] }, now), []);
  assert.deepEqual(completableDocuments({ ...base, failedRules: [documentRule], job: { ...job, isActive: false } }, now), []);
  assert.deepEqual(completableDocuments({ ...base, failedRules: [documentRule] }, new Date("2027-03-01T00:00:00Z")), []);
});
