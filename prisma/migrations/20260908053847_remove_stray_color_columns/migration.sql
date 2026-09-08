/*
  Warnings:

  - You are about to drop the column `color` on the `Location` table. All the data in the column will be lost.
  - You are about to drop the column `color` on the `StaffRole` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Location" DROP COLUMN "color";

-- AlterTable
ALTER TABLE "StaffRole" DROP COLUMN "color";
