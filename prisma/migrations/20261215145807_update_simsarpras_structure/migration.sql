-- AlterTable
ALTER TABLE `assets` ADD COLUMN `available_quantity` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `borrowed_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `damaged_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `disposed_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `maintenance_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `tracking_type` ENUM('INDIVIDUAL', 'QUANTITY') NOT NULL DEFAULT 'INDIVIDUAL';

-- AlterTable
ALTER TABLE `borrowing_items` ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `returned_damaged_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `returned_maintenance_quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `returned_quantity` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `borrowings` ADD COLUMN `borrower_details` TEXT NULL,
    ADD COLUMN `borrower_name` VARCHAR(150) NOT NULL DEFAULT '',
    ADD COLUMN `recorded_by` CHAR(36) NULL,
    MODIFY `borrower_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `rooms` ADD COLUMN `management_unit` ENUM('UMUM', 'LABORATORIUM', 'TU') NOT NULL DEFAULT 'UMUM';

-- AlterTable
ALTER TABLE `users` MODIFY `role` ENUM('WAKASEK_SARPRAS', 'KEPALA_LAB', 'KEPALA_TU', 'ADMIN', 'SARPRAS', 'TEACHER', 'PRINCIPAL') NOT NULL DEFAULT 'WAKASEK_SARPRAS';

-- CreateIndex
CREATE INDEX `assets_tracking_type_idx` ON `assets`(`tracking_type`);

-- CreateIndex
CREATE INDEX `borrowings_recorded_by_idx` ON `borrowings`(`recorded_by`);

-- CreateIndex
CREATE INDEX `rooms_management_unit_idx` ON `rooms`(`management_unit`);

-- AddForeignKey
ALTER TABLE `borrowings` ADD CONSTRAINT `borrowings_recorded_by_fkey` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- ==========================================
-- DATA BACKFILL: USER ROLES
-- ==========================================

UPDATE `users`
SET `role` = 'WAKASEK_SARPRAS'
WHERE `username` = 'admin';

UPDATE `users`
SET `role` = 'KEPALA_LAB'
WHERE `username` = 'ahyar';


-- ==========================================
-- DATA BACKFILL: ROOM MANAGEMENT UNIT
-- ==========================================

UPDATE `rooms`
SET `management_unit` = 'LABORATORIUM'
WHERE `code` = 'LAB-1';


-- ==========================================
-- DATA BACKFILL: ASSET TRACKING
-- ==========================================

-- Seluruh aset lama menggunakan pencatatan individual.
UPDATE `assets`
SET
    `tracking_type` = 'INDIVIDUAL',
    `quantity` = 1,
    `available_quantity` = CASE
        WHEN `status` = 'AVAILABLE' THEN 1
        ELSE 0
    END,
    `borrowed_quantity` = CASE
        WHEN `status` = 'BORROWED' THEN 1
        ELSE 0
    END,
    `damaged_quantity` = CASE
        WHEN `condition` IN ('MINOR_DAMAGE', 'MAJOR_DAMAGE')
             AND `status` NOT IN ('MAINTENANCE', 'DISPOSED', 'BORROWED')
        THEN 1
        ELSE 0
    END,
    `maintenance_quantity` = CASE
        WHEN `status` = 'MAINTENANCE' THEN 1
        ELSE 0
    END,
    `disposed_quantity` = CASE
        WHEN `status` = 'DISPOSED' THEN 1
        ELSE 0
    END;


-- ==========================================
-- DATA BACKFILL: BORROWER NAME
-- ==========================================

UPDATE `borrowings` AS b
INNER JOIN `users` AS u
    ON b.`borrower_id` = u.`id`
SET b.`borrower_name` = u.`name`
WHERE b.`borrower_id` IS NOT NULL;


-- ==========================================
-- DATA BACKFILL: RETURNED BORROWING ITEMS
-- ==========================================

UPDATE `borrowing_items` AS bi
INNER JOIN `borrowings` AS b
    ON bi.`borrowing_id` = b.`id`
SET
    bi.`returned_quantity` = bi.`quantity`
WHERE b.`status` = 'RETURNED';

-- NONAKTIFKAN AKUN GURU DAN KEPALA SEKOLAH
UPDATE `users`
SET `is_active` = 0
WHERE `role` IN ('TEACHER', 'PRINCIPAL');