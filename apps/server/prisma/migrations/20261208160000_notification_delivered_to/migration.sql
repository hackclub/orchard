-- AlterTable
ALTER TABLE "notification_deliveries" ADD COLUMN     "delivered_to" TEXT[] DEFAULT ARRAY[]::TEXT[];

