-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('ADMIN', 'SARPRAS', 'TEACHER', 'PRINCIPAL') NOT NULL DEFAULT 'TEACHER',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `description` TEXT NULL,

    UNIQUE INDEX `categories_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `buildings` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `description` TEXT NULL,

    UNIQUE INDEX `buildings_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rooms` (
    `id` CHAR(36) NOT NULL,
    `building_id` CHAR(36) NOT NULL,
    `responsible_user_id` CHAR(36) NULL,
    `name` VARCHAR(150) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `floor` INTEGER NOT NULL DEFAULT 1,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',

    UNIQUE INDEX `rooms_code_key`(`code`),
    INDEX `rooms_building_id_idx`(`building_id`),
    INDEX `rooms_responsible_user_id_idx`(`responsible_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assets` (
    `id` CHAR(36) NOT NULL,
    `category_id` CHAR(36) NOT NULL,
    `created_by` CHAR(36) NOT NULL,
    `asset_code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `brand` VARCHAR(100) NULL,
    `model` VARCHAR(100) NULL,
    `serial_number` VARCHAR(100) NULL,
    `acquisition_date` DATE NULL,
    `acquisition_source` VARCHAR(150) NULL,
    `acquisition_cost` DECIMAL(15, 2) NULL,
    `condition` ENUM('GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE') NOT NULL DEFAULT 'GOOD',
    `status` ENUM('AVAILABLE', 'BORROWED', 'MAINTENANCE', 'DISPOSED') NOT NULL DEFAULT 'AVAILABLE',
    `photo_url` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assets_asset_code_key`(`asset_code`),
    INDEX `assets_category_id_idx`(`category_id`),
    INDEX `assets_created_by_idx`(`created_by`),
    INDEX `assets_status_idx`(`status`),
    INDEX `assets_condition_idx`(`condition`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_placements` (
    `id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `room_id` CHAR(36) NOT NULL,
    `assigned_by` CHAR(36) NOT NULL,
    `start_date` DATETIME(3) NOT NULL,
    `end_date` DATETIME(3) NULL,
    `notes` TEXT NULL,

    INDEX `asset_placements_asset_id_idx`(`asset_id`),
    INDEX `asset_placements_room_id_idx`(`room_id`),
    INDEX `asset_placements_assigned_by_idx`(`assigned_by`),
    INDEX `asset_placements_end_date_idx`(`end_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `borrowings` (
    `id` CHAR(36) NOT NULL,
    `borrower_id` CHAR(36) NOT NULL,
    `approved_by` CHAR(36) NULL,
    `borrowing_code` VARCHAR(50) NOT NULL,
    `purpose` TEXT NOT NULL,
    `borrow_date` DATETIME(3) NOT NULL,
    `expected_return_date` DATETIME(3) NOT NULL,
    `approved_at` DATETIME(3) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'BORROWED', 'RETURNED', 'REJECTED', 'CANCELLED', 'OVERDUE') NOT NULL DEFAULT 'PENDING',
    `notes` TEXT NULL,

    UNIQUE INDEX `borrowings_borrowing_code_key`(`borrowing_code`),
    INDEX `borrowings_borrower_id_idx`(`borrower_id`),
    INDEX `borrowings_approved_by_idx`(`approved_by`),
    INDEX `borrowings_status_idx`(`status`),
    INDEX `borrowings_expected_return_date_idx`(`expected_return_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `borrowing_items` (
    `id` CHAR(36) NOT NULL,
    `borrowing_id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `condition_before` ENUM('GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE') NOT NULL,
    `condition_after` ENUM('GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE') NULL,
    `returned_at` DATETIME(3) NULL,
    `notes` TEXT NULL,

    INDEX `borrowing_items_borrowing_id_idx`(`borrowing_id`),
    INDEX `borrowing_items_asset_id_idx`(`asset_id`),
    INDEX `borrowing_items_returned_at_idx`(`returned_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `maintenance_reports` (
    `id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `reporter_id` CHAR(36) NOT NULL,
    `report_code` VARCHAR(50) NOT NULL,
    `description` TEXT NOT NULL,
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL,
    `status` ENUM('REPORTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'REPORTED',
    `reported_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    UNIQUE INDEX `maintenance_reports_report_code_key`(`report_code`),
    INDEX `maintenance_reports_asset_id_idx`(`asset_id`),
    INDEX `maintenance_reports_reporter_id_idx`(`reporter_id`),
    INDEX `maintenance_reports_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `maintenance_histories` (
    `id` CHAR(36) NOT NULL,
    `maintenance_report_id` CHAR(36) NOT NULL,
    `performed_by` CHAR(36) NOT NULL,
    `vendor_id` CHAR(36) NULL,
    `action` TEXT NOT NULL,
    `cost` DECIMAL(15, 2) NULL,
    `performed_at` DATETIME(3) NOT NULL,
    `notes` TEXT NULL,

    INDEX `maintenance_histories_maintenance_report_id_idx`(`maintenance_report_id`),
    INDEX `maintenance_histories_performed_by_idx`(`performed_by`),
    INDEX `maintenance_histories_vendor_id_idx`(`vendor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mutations` (
    `id` CHAR(36) NOT NULL,
    `requested_by` CHAR(36) NOT NULL,
    `approved_by` CHAR(36) NULL,
    `mutation_code` VARCHAR(50) NOT NULL,
    `mutation_date` DATETIME(3) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `reason` TEXT NOT NULL,
    `notes` TEXT NULL,

    UNIQUE INDEX `mutations_mutation_code_key`(`mutation_code`),
    INDEX `mutations_requested_by_idx`(`requested_by`),
    INDEX `mutations_approved_by_idx`(`approved_by`),
    INDEX `mutations_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mutation_items` (
    `id` CHAR(36) NOT NULL,
    `mutation_id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `from_room_id` CHAR(36) NULL,
    `to_room_id` CHAR(36) NULL,
    `notes` TEXT NULL,

    INDEX `mutation_items_mutation_id_idx`(`mutation_id`),
    INDEX `mutation_items_asset_id_idx`(`asset_id`),
    INDEX `mutation_items_from_room_id_idx`(`from_room_id`),
    INDEX `mutation_items_to_room_id_idx`(`to_room_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendors` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `contact_person` VARCHAR(150) NULL,
    `phone` VARCHAR(30) NULL,
    `email` VARCHAR(150) NULL,
    `address` TEXT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `procurements` (
    `id` CHAR(36) NOT NULL,
    `requested_by` CHAR(36) NOT NULL,
    `approved_by` CHAR(36) NULL,
    `vendor_id` CHAR(36) NULL,
    `procurement_code` VARCHAR(50) NOT NULL,
    `request_date` DATE NOT NULL,
    `received_date` DATE NULL,
    `total_cost` DECIMAL(15, 2) NULL,
    `status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ORDERED', 'PARTIALLY_RECEIVED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `notes` TEXT NULL,
    `document_url` VARCHAR(500) NULL,

    UNIQUE INDEX `procurements_procurement_code_key`(`procurement_code`),
    INDEX `procurements_requested_by_idx`(`requested_by`),
    INDEX `procurements_approved_by_idx`(`approved_by`),
    INDEX `procurements_vendor_id_idx`(`vendor_id`),
    INDEX `procurements_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `procurement_items` (
    `id` CHAR(36) NOT NULL,
    `procurement_id` CHAR(36) NOT NULL,
    `category_id` CHAR(36) NULL,
    `item_name` VARCHAR(150) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `received_quantity` INTEGER NOT NULL DEFAULT 0,
    `unit_price` DECIMAL(15, 2) NOT NULL,
    `specifications` TEXT NULL,

    INDEX `procurement_items_procurement_id_idx`(`procurement_id`),
    INDEX `procurement_items_category_id_idx`(`category_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `disposals` (
    `id` CHAR(36) NOT NULL,
    `requested_by` CHAR(36) NOT NULL,
    `approved_by` CHAR(36) NULL,
    `disposal_code` VARCHAR(50) NOT NULL,
    `request_date` DATE NOT NULL,
    `approval_date` DATE NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `reason` TEXT NOT NULL,
    `document_url` VARCHAR(500) NULL,

    UNIQUE INDEX `disposals_disposal_code_key`(`disposal_code`),
    INDEX `disposals_requested_by_idx`(`requested_by`),
    INDEX `disposals_approved_by_idx`(`approved_by`),
    INDEX `disposals_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `disposal_items` (
    `id` CHAR(36) NOT NULL,
    `disposal_id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `condition_notes` TEXT NULL,

    INDEX `disposal_items_disposal_id_idx`(`disposal_id`),
    INDEX `disposal_items_asset_id_idx`(`asset_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `message` TEXT NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_user_id_idx`(`user_id`),
    INDEX `notifications_is_read_idx`(`is_read`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NULL,
    `action` VARCHAR(100) NOT NULL,
    `entity_type` VARCHAR(100) NOT NULL,
    `entity_id` CHAR(36) NOT NULL,
    `old_values` JSON NULL,
    `new_values` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_user_id_idx`(`user_id`),
    INDEX `audit_logs_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    INDEX `audit_logs_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `school_settings` (
    `id` CHAR(36) NOT NULL,
    `school_name` VARCHAR(200) NOT NULL,
    `npsn` VARCHAR(20) NULL,
    `address` TEXT NULL,
    `phone` VARCHAR(30) NULL,
    `email` VARCHAR(150) NULL,
    `logo_url` VARCHAR(500) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_building_id_fkey` FOREIGN KEY (`building_id`) REFERENCES `buildings`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_responsible_user_id_fkey` FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `asset_placements` ADD CONSTRAINT `asset_placements_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `asset_placements` ADD CONSTRAINT `asset_placements_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `asset_placements` ADD CONSTRAINT `asset_placements_assigned_by_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `borrowings` ADD CONSTRAINT `borrowings_borrower_id_fkey` FOREIGN KEY (`borrower_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `borrowings` ADD CONSTRAINT `borrowings_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `borrowing_items` ADD CONSTRAINT `borrowing_items_borrowing_id_fkey` FOREIGN KEY (`borrowing_id`) REFERENCES `borrowings`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `borrowing_items` ADD CONSTRAINT `borrowing_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `maintenance_reports` ADD CONSTRAINT `maintenance_reports_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `maintenance_reports` ADD CONSTRAINT `maintenance_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `maintenance_histories` ADD CONSTRAINT `maintenance_histories_maintenance_report_id_fkey` FOREIGN KEY (`maintenance_report_id`) REFERENCES `maintenance_reports`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `maintenance_histories` ADD CONSTRAINT `maintenance_histories_performed_by_fkey` FOREIGN KEY (`performed_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `maintenance_histories` ADD CONSTRAINT `maintenance_histories_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutations` ADD CONSTRAINT `mutations_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutations` ADD CONSTRAINT `mutations_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutation_items` ADD CONSTRAINT `mutation_items_mutation_id_fkey` FOREIGN KEY (`mutation_id`) REFERENCES `mutations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutation_items` ADD CONSTRAINT `mutation_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutation_items` ADD CONSTRAINT `mutation_items_from_room_id_fkey` FOREIGN KEY (`from_room_id`) REFERENCES `rooms`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mutation_items` ADD CONSTRAINT `mutation_items_to_room_id_fkey` FOREIGN KEY (`to_room_id`) REFERENCES `rooms`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `procurements` ADD CONSTRAINT `procurements_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `procurements` ADD CONSTRAINT `procurements_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `procurements` ADD CONSTRAINT `procurements_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `procurement_items` ADD CONSTRAINT `procurement_items_procurement_id_fkey` FOREIGN KEY (`procurement_id`) REFERENCES `procurements`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `procurement_items` ADD CONSTRAINT `procurement_items_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disposals` ADD CONSTRAINT `disposals_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disposals` ADD CONSTRAINT `disposals_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disposal_items` ADD CONSTRAINT `disposal_items_disposal_id_fkey` FOREIGN KEY (`disposal_id`) REFERENCES `disposals`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disposal_items` ADD CONSTRAINT `disposal_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
