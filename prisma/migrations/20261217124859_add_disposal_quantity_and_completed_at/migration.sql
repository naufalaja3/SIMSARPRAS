-- AlterTable
ALTER TABLE `disposal_items` ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `disposals` ADD COLUMN `completed_at` DATETIME(3) NULL;
