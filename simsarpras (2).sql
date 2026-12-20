-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 20, 2026 at 09:23 PM
-- Server version: 8.4.3
-- PHP Version: 8.3.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `simsarpras`
--

-- --------------------------------------------------------

--
-- Table structure for table `assets`
--

CREATE TABLE `assets` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `brand` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `model` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `serial_number` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `acquisition_date` date DEFAULT NULL,
  `acquisition_source` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `acquisition_cost` decimal(15,2) DEFAULT NULL,
  `condition` enum('GOOD','MINOR_DAMAGE','MAJOR_DAMAGE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'GOOD',
  `status` enum('AVAILABLE','BORROWED','MAINTENANCE','DISPOSED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'AVAILABLE',
  `photo_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `available_quantity` int NOT NULL DEFAULT '1',
  `borrowed_quantity` int NOT NULL DEFAULT '0',
  `damaged_quantity` int NOT NULL DEFAULT '0',
  `disposed_quantity` int NOT NULL DEFAULT '0',
  `maintenance_quantity` int NOT NULL DEFAULT '0',
  `quantity` int NOT NULL DEFAULT '1',
  `tracking_type` enum('INDIVIDUAL','QUANTITY') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'INDIVIDUAL'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `asset_placements`
--

CREATE TABLE `asset_placements` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `assigned_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `start_date` datetime(3) NOT NULL,
  `end_date` datetime(3) DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `asset_stock_locations`
--

CREATE TABLE `asset_stock_locations` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location_key` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `available_quantity` int NOT NULL DEFAULT '0',
  `borrowed_quantity` int NOT NULL DEFAULT '0',
  `damaged_quantity` int NOT NULL DEFAULT '0',
  `maintenance_quantity` int NOT NULL DEFAULT '0',
  `disposed_quantity` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `audit_logs`
--

CREATE TABLE `audit_logs` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_values` json DEFAULT NULL,
  `new_values` json DEFAULT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `borrowings`
--

CREATE TABLE `borrowings` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `borrower_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approved_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `borrowing_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `purpose` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `borrow_date` datetime(3) NOT NULL,
  `expected_return_date` datetime(3) NOT NULL,
  `approved_at` datetime(3) DEFAULT NULL,
  `status` enum('PENDING','APPROVED','BORROWED','RETURNED','REJECTED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `rejection_reason` text COLLATE utf8mb4_unicode_ci,
  `borrower_details` text COLLATE utf8mb4_unicode_ci,
  `borrower_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `recorded_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `borrower_institution` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `borrowing_items`
--

CREATE TABLE `borrowing_items` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `borrowing_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `condition_before` enum('GOOD','MINOR_DAMAGE','MAJOR_DAMAGE') COLLATE utf8mb4_unicode_ci NOT NULL,
  `condition_after` enum('GOOD','MINOR_DAMAGE','MAJOR_DAMAGE') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `returned_at` datetime(3) DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `quantity` int NOT NULL DEFAULT '1',
  `returned_damaged_quantity` int NOT NULL DEFAULT '0',
  `returned_maintenance_quantity` int NOT NULL DEFAULT '0',
  `returned_quantity` int NOT NULL DEFAULT '0',
  `stock_location_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `buildings`
--

CREATE TABLE `buildings` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `disposals`
--

CREATE TABLE `disposals` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `requested_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `approved_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `disposal_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `request_date` date NOT NULL,
  `approval_date` date DEFAULT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','COMPLETED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `reason` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `document_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `completed_at` datetime(3) DEFAULT NULL,
  `rejection_reason` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `disposal_items`
--

CREATE TABLE `disposal_items` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `disposal_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `condition_notes` text COLLATE utf8mb4_unicode_ci,
  `quantity` int NOT NULL DEFAULT '1',
  `stock_location_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `maintenance_histories`
--

CREATE TABLE `maintenance_histories` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `maintenance_report_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `performed_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `vendor_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost` decimal(15,2) DEFAULT NULL,
  `performed_at` datetime(3) NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `maintenance_reports`
--

CREATE TABLE `maintenance_reports` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reporter_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `report_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `severity` enum('LOW','MEDIUM','HIGH','CRITICAL') COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('REPORTED','IN_PROGRESS','COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'REPORTED',
  `reported_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completed_at` datetime(3) DEFAULT NULL,
  `quantity` int NOT NULL DEFAULT '1',
  `restored_quantity` int NOT NULL DEFAULT '0',
  `stock_location_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `mutations`
--

CREATE TABLE `mutations` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `requested_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `approved_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mutation_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mutation_date` datetime(3) NOT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','COMPLETED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `reason` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `mutation_items`
--

CREATE TABLE `mutation_items` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mutation_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `from_room_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_room_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `quantity` int NOT NULL DEFAULT '1'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `notifications`
--

CREATE TABLE `notifications` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `procurements`
--

CREATE TABLE `procurements` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `requested_by` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `approved_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `vendor_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `procurement_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `request_date` date NOT NULL,
  `received_date` date DEFAULT NULL,
  `total_cost` decimal(15,2) DEFAULT NULL,
  `status` enum('DRAFT','PENDING','APPROVED','REJECTED','ORDERED','PARTIALLY_RECEIVED','COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `document_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `procurement_items`
--

CREATE TABLE `procurement_items` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `procurement_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int NOT NULL,
  `received_quantity` int NOT NULL DEFAULT '0',
  `unit_price` decimal(15,2) NOT NULL,
  `specifications` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `rooms`
--

CREATE TABLE `rooms` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `building_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `responsible_user_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `floor` int NOT NULL DEFAULT '1',
  `status` enum('ACTIVE','INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `management_unit` enum('UMUM','LABORATORIUM','TU') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'UMUM'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `school_settings`
--

CREATE TABLE `school_settings` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `school_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `npsn` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `logo_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL,
  `academic_year` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `school_settings`
--

INSERT INTO `school_settings` (`id`, `school_name`, `npsn`, `address`, `phone`, `email`, `logo_url`, `updated_at`, `academic_year`) VALUES
('0d995d0a-26d9-4c1a-b9a7-a9ff31c03639', 'SMK MUHAMMADIYAH 2 CIBIRU', '21292819', 'Jl. Pinus, Palasari, Kec. Cibiru, Kota Bandung, Jawa Barat 40615', '08932382327', 'smkm2cibiru@gmail.com', '/uploads/school/4d1a396b-1f8b-42e3-9d51-b9e108d1a9a0.png', '2026-12-20 20:59:56.805', '2026/2027');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('WAKASEK_SARPRAS','KEPALA_LAB','KEPALA_TU','ADMIN','SARPRAS','TEACHER','PRINCIPAL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'WAKASEK_SARPRAS',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `deleted_at` datetime(3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `username`, `email`, `password_hash`, `role`, `is_active`, `created_at`, `updated_at`, `deleted_at`) VALUES
('14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'Administrator', 'admin', 'admin@simsarpras.local', '$2b$12$VO3qoOd4vmbOFIm9jHhe.OoLoyycrKvVsHnwjJJuD2g8CCu2ZAnOy', 'WAKASEK_SARPRAS', 1, '2026-12-02 18:39:50.630', '2026-12-15 13:51:42.369', NULL),
('538783b5-1a70-467c-b307-d8124a14944a', 'Risa', 'risa', 'risa@gmail.com', '$2b$12$iw0alxye2I96L7UePiyHruLg1r7.//HRYQoWirjun.f24u7XTbfwm', 'KEPALA_TU', 1, '2026-12-17 19:46:45.679', '2026-12-17 19:46:45.679', NULL),
('b38f823d-007f-4f6c-bb97-e44277cbb4e1', 'ahyaR', 'ahyar', 'asd@asd.com', '$2b$12$GaMkmDuA4Ljx1iuGvzdCYOwlbO12pj358ATKuvzsfiw..L1ntrhiW', 'KEPALA_LAB', 1, '2026-12-15 04:15:12.801', '2026-12-16 19:23:48.569', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `vendors`
--

CREATE TABLE `vendors` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contact_person` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `_prisma_migrations`
--

CREATE TABLE `_prisma_migrations` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `checksum` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `finished_at` datetime(3) DEFAULT NULL,
  `migration_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `logs` text COLLATE utf8mb4_unicode_ci,
  `rolled_back_at` datetime(3) DEFAULT NULL,
  `started_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `applied_steps_count` int UNSIGNED NOT NULL DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `_prisma_migrations`
--

INSERT INTO `_prisma_migrations` (`id`, `checksum`, `finished_at`, `migration_name`, `logs`, `rolled_back_at`, `started_at`, `applied_steps_count`) VALUES
('18075c87-c996-4faf-9860-bbd3162d2819', '3b0117bc735e4d45e67e2b87c4eb9e5eefbc15ac51609ddcb74b1226442bac2e', '2026-12-20 17:00:14.892', '20261220162346_add_asset_stock_locations', NULL, NULL, '2026-12-20 17:00:14.439', 1),
('1d232fee-4297-4ccb-b909-fe1f6692bca1', '235f501e098466896dd4f1cd7a181b383fba59ab2bd6fdc3e920a07dc7fc386d', '2026-12-02 18:33:55.771', '20261126040719_init', NULL, NULL, '2026-12-02 18:33:54.262', 1),
('20ed2f55-2944-429d-bcd1-ccd0400e479b', '468028f36b1fb5f9d96964449a976946c50044cd271c47106fe35d90c7183e98', '2026-12-17 07:36:21.046', '20261217073621_add_maintenance_restored_quantity', NULL, NULL, '2026-12-17 07:36:21.033', 1),
('22b0ecd1-f944-485c-95e5-0370a084e0fd', '4a4ba6c0d1c180fa0fd4a13ec1c099bf039e49c6f7736fd7c31b00447ed886b0', '2026-12-20 17:52:21.800', '20261220175221_add_school_academic_year', NULL, NULL, '2026-12-20 17:52:21.790', 1),
('629ed508-f7b0-4f9a-a3f3-81b2b0b3af4f', '1455f167a4df83d412bf9c5eb4910c0abb8fdb460b8b3a2d321781373ed2fd44', '2026-12-02 18:33:55.803', '20261127022748_add_user_soft_delete', NULL, NULL, '2026-12-02 18:33:55.772', 1),
('9bda7f4c-7080-446a-b38f-f218582c5449', '3b3cfde1d4415d113165f457bc8c40ea58d4584e5a7d5dedcdf37363eeee9521', '2026-12-17 12:26:22.447', '20261217122313_remove_borrowing_overdue_status', NULL, NULL, '2026-12-17 12:26:22.260', 1),
('9d086d97-6d0b-4a5d-8651-b8a8410132ec', '788ad5cc4e3eec41f760e7e4579a53c56ac3fcc1e69a75e3be78829ba5148d17', '2026-12-15 18:53:53.045', '20261215185353_add_borrower_institution', NULL, NULL, '2026-12-15 18:53:53.031', 1),
('9f648ed4-33c8-4106-914a-6aa16f3608c8', '074e92805b4386319f4b44938e4063644265beaab6c1bd9ab19e8f4e5ce1c4f2', '2026-12-17 13:05:32.058', '20261217130532_add_disposal_rejection_reason', NULL, NULL, '2026-12-17 13:05:32.046', 1),
('ca7c1cac-4422-414b-b90b-efe8a9f55aa0', '4d0dac3107ad37b49f146e5b87c8de02009eb9be614455508d47523134858217', '2026-12-15 15:07:59.614', '20261215145807_update_simsarpras_structure', NULL, NULL, '2026-12-15 15:07:59.317', 1),
('e3809790-c120-4f26-9c27-5f230ba52cd8', 'a95d45492ac60df645656adfadabd284063909fe394ea950dca769b8dfe768e2', '2026-12-16 20:30:43.634', '20261216203043_add_maintenance_report_quantity', NULL, NULL, '2026-12-16 20:30:43.616', 1),
('e3ea9e7b-24c7-44ac-ad62-b391a669e979', '48fb4bcd2dd3e7b146b6f235c1d8177c23d2caa88b097d7397f464b459b184bf', '2026-12-17 12:50:21.803', '20261217124859_add_disposal_quantity_and_completed_at', NULL, NULL, '2026-12-17 12:50:21.782', 1),
('f4dc5bbc-2b5d-45cd-bbfe-9ec4fb853558', '6d306b8703ac117c78addc7c0490e4e6376300b292d26ccab1f853528f8789a5', '2026-12-13 20:38:00.415', '20261213203800_add_borrowing_rejection_reason', NULL, NULL, '2026-12-13 20:38:00.399', 1);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `assets`
--
ALTER TABLE `assets`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `assets_asset_code_key` (`asset_code`),
  ADD KEY `assets_category_id_idx` (`category_id`),
  ADD KEY `assets_created_by_idx` (`created_by`),
  ADD KEY `assets_status_idx` (`status`),
  ADD KEY `assets_condition_idx` (`condition`),
  ADD KEY `assets_tracking_type_idx` (`tracking_type`);

--
-- Indexes for table `asset_placements`
--
ALTER TABLE `asset_placements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `asset_placements_asset_id_idx` (`asset_id`),
  ADD KEY `asset_placements_room_id_idx` (`room_id`),
  ADD KEY `asset_placements_assigned_by_idx` (`assigned_by`),
  ADD KEY `asset_placements_end_date_idx` (`end_date`);

--
-- Indexes for table `asset_stock_locations`
--
ALTER TABLE `asset_stock_locations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `asset_stock_locations_asset_id_location_key_key` (`asset_id`,`location_key`),
  ADD KEY `asset_stock_locations_asset_id_idx` (`asset_id`),
  ADD KEY `asset_stock_locations_room_id_idx` (`room_id`);

--
-- Indexes for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `audit_logs_user_id_idx` (`user_id`),
  ADD KEY `audit_logs_entity_type_entity_id_idx` (`entity_type`,`entity_id`),
  ADD KEY `audit_logs_created_at_idx` (`created_at`);

--
-- Indexes for table `borrowings`
--
ALTER TABLE `borrowings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `borrowings_borrowing_code_key` (`borrowing_code`),
  ADD KEY `borrowings_borrower_id_idx` (`borrower_id`),
  ADD KEY `borrowings_approved_by_idx` (`approved_by`),
  ADD KEY `borrowings_status_idx` (`status`),
  ADD KEY `borrowings_expected_return_date_idx` (`expected_return_date`),
  ADD KEY `borrowings_recorded_by_idx` (`recorded_by`);

--
-- Indexes for table `borrowing_items`
--
ALTER TABLE `borrowing_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `borrowing_items_borrowing_id_idx` (`borrowing_id`),
  ADD KEY `borrowing_items_asset_id_idx` (`asset_id`),
  ADD KEY `borrowing_items_returned_at_idx` (`returned_at`),
  ADD KEY `borrowing_items_stock_location_id_idx` (`stock_location_id`);

--
-- Indexes for table `buildings`
--
ALTER TABLE `buildings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `buildings_code_key` (`code`);

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `categories_code_key` (`code`);

--
-- Indexes for table `disposals`
--
ALTER TABLE `disposals`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `disposals_disposal_code_key` (`disposal_code`),
  ADD KEY `disposals_requested_by_idx` (`requested_by`),
  ADD KEY `disposals_approved_by_idx` (`approved_by`),
  ADD KEY `disposals_status_idx` (`status`);

--
-- Indexes for table `disposal_items`
--
ALTER TABLE `disposal_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `disposal_items_disposal_id_idx` (`disposal_id`),
  ADD KEY `disposal_items_asset_id_idx` (`asset_id`),
  ADD KEY `disposal_items_stock_location_id_idx` (`stock_location_id`);

--
-- Indexes for table `maintenance_histories`
--
ALTER TABLE `maintenance_histories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `maintenance_histories_maintenance_report_id_idx` (`maintenance_report_id`),
  ADD KEY `maintenance_histories_performed_by_idx` (`performed_by`),
  ADD KEY `maintenance_histories_vendor_id_idx` (`vendor_id`);

--
-- Indexes for table `maintenance_reports`
--
ALTER TABLE `maintenance_reports`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `maintenance_reports_report_code_key` (`report_code`),
  ADD KEY `maintenance_reports_asset_id_idx` (`asset_id`),
  ADD KEY `maintenance_reports_reporter_id_idx` (`reporter_id`),
  ADD KEY `maintenance_reports_status_idx` (`status`),
  ADD KEY `maintenance_reports_stock_location_id_idx` (`stock_location_id`);

--
-- Indexes for table `mutations`
--
ALTER TABLE `mutations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `mutations_mutation_code_key` (`mutation_code`),
  ADD KEY `mutations_requested_by_idx` (`requested_by`),
  ADD KEY `mutations_approved_by_idx` (`approved_by`),
  ADD KEY `mutations_status_idx` (`status`);

--
-- Indexes for table `mutation_items`
--
ALTER TABLE `mutation_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `mutation_items_mutation_id_idx` (`mutation_id`),
  ADD KEY `mutation_items_asset_id_idx` (`asset_id`),
  ADD KEY `mutation_items_from_room_id_idx` (`from_room_id`),
  ADD KEY `mutation_items_to_room_id_idx` (`to_room_id`);

--
-- Indexes for table `notifications`
--
ALTER TABLE `notifications`
  ADD PRIMARY KEY (`id`),
  ADD KEY `notifications_user_id_idx` (`user_id`),
  ADD KEY `notifications_is_read_idx` (`is_read`);

--
-- Indexes for table `procurements`
--
ALTER TABLE `procurements`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `procurements_procurement_code_key` (`procurement_code`),
  ADD KEY `procurements_requested_by_idx` (`requested_by`),
  ADD KEY `procurements_approved_by_idx` (`approved_by`),
  ADD KEY `procurements_vendor_id_idx` (`vendor_id`),
  ADD KEY `procurements_status_idx` (`status`);

--
-- Indexes for table `procurement_items`
--
ALTER TABLE `procurement_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `procurement_items_procurement_id_idx` (`procurement_id`),
  ADD KEY `procurement_items_category_id_idx` (`category_id`);

--
-- Indexes for table `rooms`
--
ALTER TABLE `rooms`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `rooms_code_key` (`code`),
  ADD KEY `rooms_building_id_idx` (`building_id`),
  ADD KEY `rooms_responsible_user_id_idx` (`responsible_user_id`),
  ADD KEY `rooms_management_unit_idx` (`management_unit`);

--
-- Indexes for table `school_settings`
--
ALTER TABLE `school_settings`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_username_key` (`username`),
  ADD UNIQUE KEY `users_email_key` (`email`);

--
-- Indexes for table `vendors`
--
ALTER TABLE `vendors`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `_prisma_migrations`
--
ALTER TABLE `_prisma_migrations`
  ADD PRIMARY KEY (`id`);

--
-- Constraints for dumped tables
--

--
-- Constraints for table `assets`
--
ALTER TABLE `assets`
  ADD CONSTRAINT `assets_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `assets_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `asset_placements`
--
ALTER TABLE `asset_placements`
  ADD CONSTRAINT `asset_placements_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `asset_placements_assigned_by_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `asset_placements_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `asset_stock_locations`
--
ALTER TABLE `asset_stock_locations`
  ADD CONSTRAINT `asset_stock_locations_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `asset_stock_locations_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `borrowings`
--
ALTER TABLE `borrowings`
  ADD CONSTRAINT `borrowings_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `borrowings_borrower_id_fkey` FOREIGN KEY (`borrower_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `borrowings_recorded_by_fkey` FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `borrowing_items`
--
ALTER TABLE `borrowing_items`
  ADD CONSTRAINT `borrowing_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `borrowing_items_borrowing_id_fkey` FOREIGN KEY (`borrowing_id`) REFERENCES `borrowings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `borrowing_items_stock_location_id_fkey` FOREIGN KEY (`stock_location_id`) REFERENCES `asset_stock_locations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `disposals`
--
ALTER TABLE `disposals`
  ADD CONSTRAINT `disposals_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `disposals_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `disposal_items`
--
ALTER TABLE `disposal_items`
  ADD CONSTRAINT `disposal_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `disposal_items_disposal_id_fkey` FOREIGN KEY (`disposal_id`) REFERENCES `disposals` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `disposal_items_stock_location_id_fkey` FOREIGN KEY (`stock_location_id`) REFERENCES `asset_stock_locations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `maintenance_histories`
--
ALTER TABLE `maintenance_histories`
  ADD CONSTRAINT `maintenance_histories_maintenance_report_id_fkey` FOREIGN KEY (`maintenance_report_id`) REFERENCES `maintenance_reports` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `maintenance_histories_performed_by_fkey` FOREIGN KEY (`performed_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `maintenance_histories_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `maintenance_reports`
--
ALTER TABLE `maintenance_reports`
  ADD CONSTRAINT `maintenance_reports_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `maintenance_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `maintenance_reports_stock_location_id_fkey` FOREIGN KEY (`stock_location_id`) REFERENCES `asset_stock_locations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `mutations`
--
ALTER TABLE `mutations`
  ADD CONSTRAINT `mutations_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `mutations_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `mutation_items`
--
ALTER TABLE `mutation_items`
  ADD CONSTRAINT `mutation_items_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `mutation_items_from_room_id_fkey` FOREIGN KEY (`from_room_id`) REFERENCES `rooms` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `mutation_items_mutation_id_fkey` FOREIGN KEY (`mutation_id`) REFERENCES `mutations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `mutation_items_to_room_id_fkey` FOREIGN KEY (`to_room_id`) REFERENCES `rooms` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `notifications`
--
ALTER TABLE `notifications`
  ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `procurements`
--
ALTER TABLE `procurements`
  ADD CONSTRAINT `procurements_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `procurements_requested_by_fkey` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `procurements_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `procurement_items`
--
ALTER TABLE `procurement_items`
  ADD CONSTRAINT `procurement_items_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `procurement_items_procurement_id_fkey` FOREIGN KEY (`procurement_id`) REFERENCES `procurements` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `rooms`
--
ALTER TABLE `rooms`
  ADD CONSTRAINT `rooms_building_id_fkey` FOREIGN KEY (`building_id`) REFERENCES `buildings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `rooms_responsible_user_id_fkey` FOREIGN KEY (`responsible_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
