/*
  Warnings:

  - The values [OVERDUE] on the enum `borrowings_status` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterTable
ALTER TABLE `borrowings` MODIFY `status` ENUM('PENDING', 'APPROVED', 'BORROWED', 'RETURNED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING';
