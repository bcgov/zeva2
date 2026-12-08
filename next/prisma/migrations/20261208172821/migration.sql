-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Notification" ADD VALUE 'CREDIT_AGREEMENT' BEFORE 'CREDIT_APPLICATION';
ALTER TYPE "Notification" ADD VALUE 'PENALTY_CREDIT' AFTER 'MODEL_YEAR_REPORT';
ALTER TYPE "Notification" ADD VALUE 'REASSESSMENT' AFTER 'PENALTY_CREDIT';
ALTER TYPE "Notification" ADD VALUE 'SUPPLEMENTARY_REPORT' AFTER 'REASSESSMENT';
