-- CreateEnum
CREATE TYPE "EdgeMovePhase" AS ENUM ('preparing', 'ready', 'draining');

-- AlterTable
ALTER TABLE "edge_hostnames" ADD COLUMN     "move_cert_id" VARCHAR(64),
ADD COLUMN     "move_drain_until" TIMESTAMP(6),
ADD COLUMN     "move_from" "EdgeProvider",
ADD COLUMN     "move_issue" TEXT,
ADD COLUMN     "move_lock" "EdgeLockMode" NOT NULL DEFAULT 'off',
ADD COLUMN     "move_phase" "EdgeMovePhase",
ADD COLUMN     "move_records" JSONB,
ADD COLUMN     "move_started_at" TIMESTAMP(6),
ADD COLUMN     "move_ttl" INTEGER;

