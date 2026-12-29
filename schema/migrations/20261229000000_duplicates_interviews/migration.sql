-- CreateEnum
CREATE TYPE "DuplicatePolicy" AS ENUM ('BLOCK', 'REJECT_ALL', 'ALLOW');

-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'INTERVIEW';

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "duplicatePolicy" "DuplicatePolicy" NOT NULL DEFAULT 'BLOCK';

-- CreateTable
CREATE TABLE "Interview" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL,
    "details" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Interview_candidateId_key" ON "Interview"("candidateId");

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
