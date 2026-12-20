
/*
  Migration: add_asset_stock_locations

  Strategy:
  1. Create stock location table.
  2. Seed locations from asset placement history.
  3. Copy aggregate stock only to each asset's current location.
  4. Add nullable stock_location_id columns.
  5. Backfill historical transactions.
  6. Change stock_location_id to NOT NULL.
  7. Add indexes and foreign keys.
  8. Add mutation_items.quantity.

  Existing transaction records are preserved.
*/

-- =====================================================
-- 1. CREATE ASSET STOCK LOCATIONS
-- =====================================================

CREATE TABLE `asset_stock_locations` (
    `id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `room_id` CHAR(36) NULL,
    `location_key` VARCHAR(50) NOT NULL,
    `available_quantity` INTEGER NOT NULL DEFAULT 0,
    `borrowed_quantity` INTEGER NOT NULL DEFAULT 0,
    `damaged_quantity` INTEGER NOT NULL DEFAULT 0,
    `maintenance_quantity` INTEGER NOT NULL DEFAULT 0,
    `disposed_quantity` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `asset_stock_locations_asset_id_idx`(`asset_id`),
    INDEX `asset_stock_locations_room_id_idx`(`room_id`),
    UNIQUE INDEX `asset_stock_locations_asset_id_location_key_key`(`asset_id`, `location_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- =====================================================
-- 2. SEED LOCATIONS FROM PLACEMENT HISTORY
-- =====================================================
-- Current placement receives the asset's aggregate balance.
-- Historical placements receive zero balance.
-- This prevents historical locations from duplicating stock.

INSERT INTO `asset_stock_locations` (
    `id`,
    `asset_id`,
    `room_id`,
    `location_key`,
    `available_quantity`,
    `borrowed_quantity`,
    `damaged_quantity`,
    `maintenance_quantity`,
    `disposed_quantity`,
    `created_at`,
    `updated_at`
)
SELECT
    UUID(),
    locations.asset_id,
    locations.room_id,
    locations.room_id,
    CASE WHEN locations.is_current = 1 THEN a.available_quantity ELSE 0 END,
    CASE WHEN locations.is_current = 1 THEN a.borrowed_quantity ELSE 0 END,
    CASE WHEN locations.is_current = 1 THEN a.damaged_quantity ELSE 0 END,
    CASE WHEN locations.is_current = 1 THEN a.maintenance_quantity ELSE 0 END,
    CASE WHEN locations.is_current = 1 THEN a.disposed_quantity ELSE 0 END,
    NOW(3),
    NOW(3)
FROM (
    SELECT
        ap.asset_id,
        ap.room_id,
        MAX(ap.end_date IS NULL) AS is_current
    FROM `asset_placements` ap
    GROUP BY ap.asset_id, ap.room_id
) AS locations
INNER JOIN `assets` a ON a.id = locations.asset_id;


-- =====================================================
-- 3. ADD FOREIGN KEYS FOR STOCK LOCATIONS
-- =====================================================

ALTER TABLE `asset_stock_locations`
ADD CONSTRAINT `asset_stock_locations_asset_id_fkey`
FOREIGN KEY (`asset_id`)
REFERENCES `assets`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `asset_stock_locations`
ADD CONSTRAINT `asset_stock_locations_room_id_fkey`
FOREIGN KEY (`room_id`)
REFERENCES `rooms`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;


-- =====================================================
-- 4. ADD TEMPORARY NULLABLE TRANSACTION COLUMNS
-- =====================================================

ALTER TABLE `borrowing_items`
ADD COLUMN `stock_location_id` CHAR(36) NULL;

ALTER TABLE `maintenance_reports`
ADD COLUMN `stock_location_id` CHAR(36) NULL;

ALTER TABLE `disposal_items`
ADD COLUMN `stock_location_id` CHAR(36) NULL;


-- =====================================================
-- 5. BACKFILL BORROWING ITEMS
-- =====================================================
-- Match transaction date against historical placement.
-- If the date predates the first recorded placement,
-- use the earliest recorded placement for that asset.
--
-- This also maps historical K-01 transactions to
-- Lab Komputer, including the five transactions on
-- 15 December 2026 at 17:00.

UPDATE `borrowing_items` bi
INNER JOIN `borrowings` b ON b.id = bi.borrowing_id
SET bi.stock_location_id = (
    SELECT asl.id
    FROM `asset_stock_locations` asl
    INNER JOIN `asset_placements` ap
        ON ap.asset_id = asl.asset_id
        AND ap.room_id = asl.room_id
    WHERE asl.asset_id = bi.asset_id
    ORDER BY
        CASE
            WHEN b.borrow_date >= ap.start_date
             AND (ap.end_date IS NULL OR b.borrow_date <= ap.end_date)
            THEN 0
            ELSE 1
        END ASC,
        ap.start_date ASC
    LIMIT 1
);


-- =====================================================
-- 6. BACKFILL MAINTENANCE REPORTS
-- =====================================================
-- Use report date and historical placement.

UPDATE `maintenance_reports` mr
SET mr.stock_location_id = (
    SELECT asl.id
    FROM `asset_stock_locations` asl
    INNER JOIN `asset_placements` ap
        ON ap.asset_id = asl.asset_id
        AND ap.room_id = asl.room_id
    WHERE asl.asset_id = mr.asset_id
    ORDER BY
        CASE
            WHEN mr.reported_at >= ap.start_date
             AND (ap.end_date IS NULL OR mr.reported_at <= ap.end_date)
            THEN 0
            ELSE 1
        END ASC,
        ap.start_date ASC
    LIMIT 1
);


-- =====================================================
-- 7. BACKFILL DISPOSAL ITEMS
-- =====================================================
-- Use disposal completion date and historical placement.

UPDATE `disposal_items` di
INNER JOIN `disposals` d ON d.id = di.disposal_id
SET di.stock_location_id = (
    SELECT asl.id
    FROM `asset_stock_locations` asl
    INNER JOIN `asset_placements` ap
        ON ap.asset_id = asl.asset_id
        AND ap.room_id = asl.room_id
    WHERE asl.asset_id = di.asset_id
    ORDER BY
        CASE
            WHEN d.completed_at IS NOT NULL
             AND d.completed_at >= ap.start_date
             AND (ap.end_date IS NULL OR d.completed_at <= ap.end_date)
            THEN 0
            ELSE 1
        END ASC,
        ap.start_date ASC
    LIMIT 1
);


-- =====================================================
-- 8. ENFORCE REQUIRED LOCATION REFERENCES
-- =====================================================
-- These statements will fail if any historical row
-- could not be mapped. Do not bypass such a failure.

ALTER TABLE `borrowing_items`
MODIFY COLUMN `stock_location_id` CHAR(36) NOT NULL;

ALTER TABLE `maintenance_reports`
MODIFY COLUMN `stock_location_id` CHAR(36) NOT NULL;

ALTER TABLE `disposal_items`
MODIFY COLUMN `stock_location_id` CHAR(36) NOT NULL;


-- =====================================================
-- 9. ADD INDEXES
-- =====================================================

CREATE INDEX `borrowing_items_stock_location_id_idx`
ON `borrowing_items`(`stock_location_id`);

CREATE INDEX `maintenance_reports_stock_location_id_idx`
ON `maintenance_reports`(`stock_location_id`);

CREATE INDEX `disposal_items_stock_location_id_idx`
ON `disposal_items`(`stock_location_id`);


-- =====================================================
-- 10. ADD TRANSACTION FOREIGN KEYS
-- =====================================================

ALTER TABLE `borrowing_items`
ADD CONSTRAINT `borrowing_items_stock_location_id_fkey`
FOREIGN KEY (`stock_location_id`)
REFERENCES `asset_stock_locations`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `maintenance_reports`
ADD CONSTRAINT `maintenance_reports_stock_location_id_fkey`
FOREIGN KEY (`stock_location_id`)
REFERENCES `asset_stock_locations`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `disposal_items`
ADD CONSTRAINT `disposal_items_stock_location_id_fkey`
FOREIGN KEY (`stock_location_id`)
REFERENCES `asset_stock_locations`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;


-- =====================================================
-- 11. ADD MUTATION ITEM QUANTITY
-- =====================================================

ALTER TABLE `mutation_items`
ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 1;
