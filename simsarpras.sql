-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 15, 2026 at 09:15 PM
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

--
-- Dumping data for table `assets`
--

INSERT INTO `assets` (`id`, `category_id`, `created_by`, `asset_code`, `name`, `brand`, `model`, `serial_number`, `acquisition_date`, `acquisition_source`, `acquisition_cost`, `condition`, `status`, `photo_url`, `description`, `created_at`, `updated_at`, `available_quantity`, `borrowed_quantity`, `damaged_quantity`, `disposed_quantity`, `maintenance_quantity`, `quantity`, `tracking_type`) VALUES
('8414bce3-e0c8-4bfa-a34b-5daa058426db', '025f60ae-bb46-4ca9-9f0d-6e3906ba5605', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'INV-002', 'Laptop Lenovo', 'Lenovo', 'V15', '123qweQW@@$432', '2004-12-12', 'hibah', NULL, 'GOOD', 'AVAILABLE', NULL, NULL, '2026-12-15 04:12:31.774', '2026-12-15 20:26:12.531', 1, 0, 0, 0, 0, 1, 'INDIVIDUAL'),
('c799fc99-8c5f-43f8-a342-1ace18eba354', '025f60ae-bb46-4ca9-9f0d-6e3906ba5605', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'INV-001', 'Laptop Lenovo', 'Lenovo', 'ThinkPad', 'SN-001', '2026-12-16', NULL, NULL, 'GOOD', 'AVAILABLE', NULL, 'Laptop inventaris sekolah', '2026-12-03 17:15:44.819', '2026-12-15 20:19:06.494', 1, 0, 0, 0, 0, 1, 'INDIVIDUAL'),
('ea7a07a2-3244-44c6-b136-66bd18186250', 'a6a4d3a0-9e1c-4141-beaa-f486d5a1357b', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'K-01', 'Kursi Kelas', NULL, NULL, NULL, '2026-12-16', 'Pembelian', 1000000.00, 'GOOD', 'AVAILABLE', NULL, NULL, '2026-12-15 20:32:51.620', '2026-12-15 21:12:00.462', 10, 0, 0, 0, 0, 10, 'QUANTITY');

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

--
-- Dumping data for table `asset_placements`
--

INSERT INTO `asset_placements` (`id`, `asset_id`, `room_id`, `assigned_by`, `start_date`, `end_date`, `notes`) VALUES
('0754810a-2e81-42af-84c9-accf25c47d31', 'c799fc99-8c5f-43f8-a342-1ace18eba354', '8e046826-0382-4469-9810-67d5da42eb08', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', '2026-12-15 20:19:06.488', NULL, 'Perubahan lokasi melalui edit inventaris.'),
('34cc2084-efcc-4bc5-86af-58d818e811a9', 'ea7a07a2-3244-44c6-b136-66bd18186250', '8e046826-0382-4469-9810-67d5da42eb08', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', '2026-12-15 20:32:51.623', NULL, 'Penempatan awal saat penambahan aset.'),
('6cbe165c-1621-429f-8a31-ad2f27ebd279', '8414bce3-e0c8-4bfa-a34b-5daa058426db', '8e046826-0382-4469-9810-67d5da42eb08', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', '2026-12-15 04:12:31.776', NULL, 'Penempatan awal saat penambahan aset.');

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

--
-- Dumping data for table `audit_logs`
--

INSERT INTO `audit_logs` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `old_values`, `new_values`, `ip_address`, `created_at`) VALUES
('0d66b18b-3772-4f81-9d46-32bf19b2fdf9', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'USER', 'b38f823d-007f-4f6c-bb97-e44277cbb4e1', NULL, '{\"name\": \"ahyaR\", \"role\": \"SARPRAS\", \"email\": \"asd@asd.com\", \"isActive\": true, \"username\": \"ahyar\"}', NULL, '2026-12-15 04:15:12.806'),
('127d74df-3aa9-4e31-8dda-c39515e2239e', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', '8414bce3-e0c8-4bfa-a34b-5daa058426db', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"MAINTENANCE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"LP-1\", \"condition\": \"MINOR_DAMAGE\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"LP-1\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', NULL, '2026-12-15 20:10:56.254'),
('1312074b-276a-4840-aa0e-4a86fe18dd1e', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'USER', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', '{\"name\": \"Administrator\", \"role\": \"ADMIN\", \"email\": \"admin@simsarpras.local\", \"isActive\": true, \"username\": \"admin\"}', '{\"name\": \"Administrator\", \"role\": \"ADMIN\", \"email\": \"admin@simsarpras.local\", \"isActive\": true, \"username\": \"admin\"}', NULL, '2026-12-15 04:05:30.871'),
('1d76ace7-f038-49f4-893f-22ca3a4c7264', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'ASSET', '8414bce3-e0c8-4bfa-a34b-5daa058426db', NULL, '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"status\": \"AVAILABLE\", \"photoUrl\": null, \"roomName\": \"Lab Komputer\", \"assetCode\": \"LP-1\", \"condition\": \"GOOD\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"buildingName\": \"Gedung Barat\", \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', NULL, '2026-12-15 04:12:31.782'),
('2043d5c3-4c56-4437-9b82-864d67df84e9', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', '025f60ae-bb46-4ca9-9f0d-6e3906ba5605', NULL, '{\"code\": \"ELK\", \"name\": \"Elektronik\", \"description\": \"Peralatan elektronik sekolah\"}', NULL, '2026-12-03 16:02:12.367'),
('28ea2462-2d65-4dc8-beec-2ce46f579a5d', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RESTORE', 'ASSET', 'ea7a07a2-3244-44c6-b136-66bd18186250', '{\"quantity\": 10, \"damagedQuantity\": 2, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"availableQuantity\": 8, \"maintenanceQuantity\": 0}', '{\"quantity\": 10, \"condition\": \"GOOD\", \"stockMovement\": \"DAMAGED_TO_AVAILABLE\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"restoredQuantity\": 2, \"availableQuantity\": 10, \"maintenanceQuantity\": 0}', NULL, '2026-12-15 21:12:00.466'),
('31759434-4214-4147-b722-b10f895f2e88', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DEACTIVATE', 'USER', '29d9e02b-ab74-46a0-9985-e64b9834b8a9', '{\"isActive\": true}', '{\"isActive\": false}', NULL, '2026-12-02 18:48:38.399'),
('393522ac-e1fd-4a1b-bec8-e3a651830c12', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'USER', '2509e8b3-731c-400d-bd3c-4045370cb319', NULL, '{\"name\": \"Bobby\", \"role\": \"TEACHER\", \"email\": \"skycrapper1779@gmail.com\", \"isActive\": true, \"username\": \"boby\"}', NULL, '2026-12-05 11:48:42.882'),
('39716241-51ba-4187-bdba-4f483dedbd30', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'ASSET', 'c799fc99-8c5f-43f8-a342-1ace18eba354', NULL, '{\"name\": \"Laptop Lenovo\", \"brand\": \"Lenovo\", \"model\": \"ThinkPad\", \"status\": \"AVAILABLE\", \"assetCode\": \"INV-001\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": \"Laptop inventaris sekolah\", \"serialNumber\": \"SN-001\", \"acquisitionCost\": null, \"acquisitionDate\": null, \"acquisitionSource\": null}', NULL, '2026-12-03 17:15:44.827'),
('4074e268-0d9f-4e4b-9e10-feb8593e90e1', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', 'ea7a07a2-3244-44c6-b136-66bd18186250', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 3, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 3, \"maintenanceQuantity\": 0}', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 6, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 6, \"maintenanceQuantity\": 0}', NULL, '2026-12-15 20:58:49.435'),
('42f0e27b-559b-4a9d-880b-f3c5ed655ae6', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', 'a6f4431a-b540-45e5-86e0-219427fa7c58', NULL, '{\"code\": \"ELM\", \"name\": \"Elektronik dan Multimedia\", \"description\": null}', NULL, '2026-12-03 16:31:13.759'),
('4bf0cc49-e32d-4ea8-a9d9-4d6cd249f2a4', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', '303e5354-8043-4a10-8db5-8b86ca0fec7f', NULL, '{\"code\": \"LM\", \"name\": \"Lemari\", \"description\": null}', NULL, '2026-12-15 04:10:11.450'),
('4ddea4c6-132b-486c-8bd6-042023b4e0ec', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', 'a6a4d3a0-9e1c-4141-beaa-f486d5a1357b', NULL, '{\"code\": \"K\", \"name\": \"Kursi\", \"description\": null}', NULL, '2026-12-15 04:10:34.690'),
('519a271a-b800-4466-905f-4aa088e2c715', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DELETE', 'BUILDING', '56e02e5c-e9f3-4735-8eb0-b1eb29a84477', '{\"code\": \"GD-1\", \"name\": \"Gedung Timur\", \"description\": null}', NULL, NULL, '2026-12-15 04:15:59.400'),
('564967c5-8e4b-44a4-8056-dc5a0e4f6212', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', 'ea7a07a2-3244-44c6-b136-66bd18186250', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 7, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 7, \"maintenanceQuantity\": 0}', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 3, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 3, \"maintenanceQuantity\": 0}', NULL, '2026-12-15 20:58:25.280'),
('58b036a3-7b4b-4817-9c2e-dc98f6f4c647', '2509e8b3-731c-400d-bd3c-4045370cb319', 'CREATE', 'BORROWING', '8434e91b-a411-4a77-aef4-3d538350f3fb', NULL, '{\"items\": [{\"assetCode\": \"LP-1\", \"assetName\": \"Laptop\", \"conditionBefore\": \"GOOD\"}], \"notes\": null, \"status\": \"PENDING\", \"purpose\": \"Untuk kegiatan di lab\", \"borrowDate\": \"2026-12-15T00:00:00.000Z\", \"borrowingCode\": \"PJM-1797343101055-B89141\", \"expectedReturnDate\": \"2026-12-16T00:00:00.000Z\"}', NULL, '2026-12-15 13:58:21.085'),
('5ae7bee3-b31c-4b5e-b16d-cd9b7857feb5', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', '8414bce3-e0c8-4bfa-a34b-5daa058426db', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-002\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-002\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', NULL, '2026-12-15 20:12:32.257'),
('5eec1898-b490-4428-8e23-236f9aa0794d', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN_ITEM', 'BORROWING', '0e9d5266-402d-4685-b658-2c3924a13b73', '{\"condition\": \"GOOD\", \"assetStatus\": \"BORROWED\"}', '{\"assetCode\": \"LP-1\", \"assetName\": \"Laptop\", \"condition\": \"MINOR_DAMAGE\", \"returnedAt\": \"2026-12-15T14:12:14.029Z\", \"returnedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"assetStatus\": \"MAINTENANCE\", \"borrowingCode\": \"PJM-1797343836739-A67E0B\", \"remainingItems\": 0, \"borrowingCompleted\": true}', NULL, '2026-12-15 14:12:14.036'),
('65e3bcd6-bd4d-457c-8b7f-e7d90ae051d1', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'USER', '29d9e02b-ab74-46a0-9985-e64b9834b8a9', NULL, '{\"name\": \"Sarah Jenkins\", \"role\": \"TEACHER\", \"email\": \"sarah@gmail.com\", \"isActive\": true, \"username\": \"sarah\"}', NULL, '2026-12-02 18:45:38.931'),
('678f974c-e727-4c9b-ad17-b4d13d3b1e93', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', '9c60af62-cba9-49c5-a781-1d57ff183f6b', NULL, '{\"code\": \"KM\", \"name\": \"Komputer\", \"description\": null}', NULL, '2026-12-15 04:10:50.265'),
('6b1dec59-3bc5-466d-ac09-e9ff5aa815f0', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', 'ea7a07a2-3244-44c6-b136-66bd18186250', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 6, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 6, \"maintenanceQuantity\": 0}', '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"quantity\": 10, \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 10, \"maintenanceQuantity\": 0}', NULL, '2026-12-15 20:59:31.630'),
('6b84331f-8a51-4f0b-96c6-5c8df71fdb51', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'BUILDING', '701bfa2e-a8b4-48af-b992-bb850e76212f', NULL, '{\"code\": \"GD-3\", \"name\": \"Gedung Barat\", \"description\": null}', NULL, '2026-12-15 04:09:08.841'),
('6ccc0ac0-21c0-46b3-8aa2-5f4982c0cdb5', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'CATEGORY', '8f3eac53-0a8e-466b-bc4a-364ac3e02929', NULL, '{\"code\": \"MJ\", \"name\": \"Meja\", \"description\": null}', NULL, '2026-12-15 04:10:25.558'),
('75c9c067-25a7-4819-a4b5-bc86d7ff41d1', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'ACTIVATE', 'USER', '29d9e02b-ab74-46a0-9985-e64b9834b8a9', '{\"isActive\": false}', '{\"isActive\": true}', NULL, '2026-12-02 18:49:22.973'),
('75e80067-fcc2-467c-9516-8815c9c9bf96', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'APPROVE', 'BORROWING', '5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', '{\"status\": \"PENDING\"}', '{\"status\": \"APPROVED\", \"approvedAt\": \"2026-12-13T20:46:15.423Z\", \"approvedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowingCode\": \"PJM-1797193590066-50A18E\"}', NULL, '2026-12-13 20:46:15.440'),
('78793b77-6fef-481d-98e8-cce1ed6bc331', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DELETE', 'USER', '29d9e02b-ab74-46a0-9985-e64b9834b8a9', '{\"name\": \"Sarah Jenkins\", \"role\": \"TEACHER\", \"email\": \"saraah@gmail.com\", \"isActive\": true, \"username\": \"sarah\"}', '{\"name\": \"Sarah Jenkins\", \"role\": \"TEACHER\", \"email\": \"saraah@gmail.com\", \"isActive\": false, \"username\": \"sarah\", \"deletedAt\": \"2026-12-02T18:50:44.834Z\"}', NULL, '2026-12-02 18:50:44.841'),
('7b1cf40d-de75-4cd5-9d22-c58fef37203d', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DELETE', 'CATEGORY', '8f3eac53-0a8e-466b-bc4a-364ac3e02929', '{\"code\": \"MJ\", \"name\": \"Meja\", \"description\": null}', NULL, NULL, '2026-12-15 04:16:18.513'),
('80caefa6-171d-4150-8a42-1cb0af2ff55e', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'USER', '29d9e02b-ab74-46a0-9985-e64b9834b8a9', '{\"name\": \"Sarah Jenkins\", \"role\": \"TEACHER\", \"email\": \"sarah@gmail.com\", \"isActive\": true, \"username\": \"sarah\"}', '{\"name\": \"Sarah Jenkins\", \"role\": \"TEACHER\", \"email\": \"saraah@gmail.com\", \"isActive\": true, \"username\": \"sarah\"}', NULL, '2026-12-02 18:46:04.350'),
('88a8c252-f3aa-48b4-aaec-038a28332f80', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN', 'BORROWING_ITEM', '017f4d87-58ac-4fe9-9bb9-92eda85a6f72', '{\"borrowingStatus\": \"BORROWED\", \"returnedQuantity\": 2, \"outstandingQuantity\": 2}', '{\"notes\": null, \"assetId\": \"ea7a07a2-3244-44c6-b136-66bd18186250\", \"assetCode\": \"K-01\", \"assetName\": \"Kursi Kelas\", \"borrowingId\": \"e7507649-4635-4109-9ce2-be9897ca95dd\", \"borrowingCode\": \"PJM-1797368417214-2D56D334\", \"conditionAfter\": \"MINOR_DAMAGE\", \"returnQuantity\": 1, \"stockDestination\": \"DAMAGED\"}', NULL, '2026-12-15 21:02:31.528'),
('8b720a4a-e3d2-477f-8721-fa8c879bb7d1', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DELETE', 'CATEGORY', 'a6f4431a-b540-45e5-86e0-219427fa7c58', '{\"code\": \"ELM\", \"name\": \"Elektronik dan Multimedia\", \"description\": \"s\"}', NULL, NULL, '2026-12-03 16:46:49.506'),
('98218e8e-0007-4f6d-b6ea-8e51eda7ecba', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'BORROWING', '277b2035-2e34-4e69-a183-f02809ffbbb9', NULL, '{\"items\": [{\"name\": \"Laptop Lenovo\", \"assetId\": \"8414bce3-e0c8-4bfa-a34b-5daa058426db\", \"quantity\": 1, \"assetCode\": \"INV-002\", \"trackingType\": \"INDIVIDUAL\"}], \"status\": \"BORROWED\", \"purpose\": \"keperluan pembelajaran\", \"borrowDate\": \"2026-12-15T17:00:00.000Z\", \"recordedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowerName\": \"Akbar Rosnanda\", \"borrowingCode\": \"PJM-1797366323029-A489AE14\", \"borrowerDetails\": null, \"expectedReturnDate\": \"2026-12-16T17:00:00.000Z\", \"borrowerInstitution\": null}', NULL, '2026-12-15 20:25:23.051'),
('99219640-fae4-400c-b040-61fe6cf878b7', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN', 'BORROWING_ITEM', '017f4d87-58ac-4fe9-9bb9-92eda85a6f72', '{\"borrowingStatus\": \"BORROWED\", \"returnedQuantity\": 0, \"outstandingQuantity\": 4}', '{\"notes\": null, \"assetId\": \"ea7a07a2-3244-44c6-b136-66bd18186250\", \"assetCode\": \"K-01\", \"assetName\": \"Kursi Kelas\", \"borrowingId\": \"e7507649-4635-4109-9ce2-be9897ca95dd\", \"borrowingCode\": \"PJM-1797368417214-2D56D334\", \"conditionAfter\": \"GOOD\", \"returnQuantity\": 2, \"stockDestination\": \"AVAILABLE\"}', NULL, '2026-12-15 21:01:42.221'),
('9b3a61e2-4463-47e5-b5b4-65f2984a57e8', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN', 'BORROWING_ITEM', '017f4d87-58ac-4fe9-9bb9-92eda85a6f72', '{\"borrowingStatus\": \"BORROWED\", \"returnedQuantity\": 3, \"outstandingQuantity\": 1}', '{\"notes\": null, \"assetId\": \"ea7a07a2-3244-44c6-b136-66bd18186250\", \"assetCode\": \"K-01\", \"assetName\": \"Kursi Kelas\", \"borrowingId\": \"e7507649-4635-4109-9ce2-be9897ca95dd\", \"borrowingCode\": \"PJM-1797368417214-2D56D334\", \"conditionAfter\": \"MINOR_DAMAGE\", \"returnQuantity\": 1, \"stockDestination\": \"DAMAGED\"}', NULL, '2026-12-15 21:03:04.539'),
('9da8c020-df36-4108-be7c-8feb682d9b90', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'HANDOVER', 'BORROWING', '0e9d5266-402d-4685-b658-2c3924a13b73', '{\"status\": \"APPROVED\"}', '{\"items\": [{\"assetCode\": \"LP-1\", \"assetName\": \"Laptop\"}], \"status\": \"BORROWED\", \"handedOverBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowingCode\": \"PJM-1797343836739-A67E0B\"}', NULL, '2026-12-15 14:11:37.644'),
('9f9340b7-85fa-4031-a6cf-b5b86a94b0c2', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'BUILDING', '56e02e5c-e9f3-4735-8eb0-b1eb29a84477', NULL, '{\"code\": \"GD-1\", \"name\": \"Gedung Timur\", \"description\": null}', NULL, '2026-12-15 04:08:47.356'),
('adbad5a4-9174-45b2-b197-c79f94bf9d10', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'BORROWING', 'e7507649-4635-4109-9ce2-be9897ca95dd', NULL, '{\"items\": [{\"name\": \"Kursi Kelas\", \"assetId\": \"ea7a07a2-3244-44c6-b136-66bd18186250\", \"quantity\": 4, \"assetCode\": \"K-01\", \"trackingType\": \"QUANTITY\"}], \"status\": \"BORROWED\", \"purpose\": \"acara\", \"borrowDate\": \"2026-12-15T17:00:00.000Z\", \"recordedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowerName\": \"Akbar Rosnanda\", \"borrowingCode\": \"PJM-1797368417214-2D56D334\", \"borrowerDetails\": null, \"expectedReturnDate\": \"2026-12-16T17:00:00.000Z\", \"borrowerInstitution\": null}', NULL, '2026-12-15 21:00:17.225'),
('ae918bf0-2751-4159-88cb-4e8699b700f9', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'DELETE', 'CATEGORY', '303e5354-8043-4a10-8db5-8b86ca0fec7f', '{\"code\": \"LM\", \"name\": \"Lemari\", \"description\": null}', NULL, NULL, '2026-12-15 04:16:21.242'),
('af001ddd-3922-4585-aaab-6b2651bcf9b7', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', '8414bce3-e0c8-4bfa-a34b-5daa058426db', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"LP-1\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-002\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', NULL, '2026-12-15 20:11:36.167'),
('af91179f-2bba-49f0-b779-3ebe2c3c6524', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'ASSET', 'ea7a07a2-3244-44c6-b136-66bd18186250', NULL, '{\"name\": \"Kursi Kelas\", \"brand\": null, \"model\": null, \"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"status\": \"AVAILABLE\", \"photoUrl\": null, \"quantity\": 7, \"roomName\": \"Lab Komputer\", \"assetCode\": \"K-01\", \"condition\": \"GOOD\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"categoryId\": \"a6a4d3a0-9e1c-4141-beaa-f486d5a1357b\", \"description\": null, \"buildingName\": \"Gedung Barat\", \"serialNumber\": null, \"trackingType\": \"QUANTITY\", \"acquisitionCost\": \"1000000\", \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"damagedQuantity\": 0, \"borrowedQuantity\": 0, \"disposedQuantity\": 0, \"acquisitionSource\": \"Pembelian\", \"availableQuantity\": 7, \"maintenanceQuantity\": 0}', NULL, '2026-12-15 20:32:51.627'),
('b2f912e5-07d0-4f3d-978a-a7a9b600c426', '2509e8b3-731c-400d-bd3c-4045370cb319', 'CREATE', 'BORROWING', '0e9d5266-402d-4685-b658-2c3924a13b73', NULL, '{\"items\": [{\"assetCode\": \"LP-1\", \"assetName\": \"Laptop\", \"conditionBefore\": \"GOOD\"}], \"notes\": null, \"status\": \"PENDING\", \"purpose\": \"lab\", \"borrowDate\": \"2026-12-16T00:00:00.000Z\", \"borrowingCode\": \"PJM-1797343836739-A67E0B\", \"expectedReturnDate\": \"2026-12-17T00:00:00.000Z\"}', NULL, '2026-12-15 14:10:36.748'),
('b6470193-4253-46f0-ae52-c864286c15e0', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'HANDOVER', 'BORROWING', '5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', '{\"status\": \"APPROVED\"}', '{\"items\": [{\"assetCode\": \"INV-001\", \"assetName\": \"Laptop Lenovo\"}], \"status\": \"BORROWED\", \"handedOverBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowingCode\": \"PJM-1797193590066-50A18E\"}', NULL, '2026-12-15 14:08:51.134'),
('ba697b85-3a6a-43b9-91a6-360f8a850146', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'CREATE', 'ROOM', '8e046826-0382-4469-9810-67d5da42eb08', NULL, '{\"code\": \"LAB-1\", \"name\": \"Lab Komputer\", \"floor\": 3, \"status\": \"ACTIVE\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"responsibleUserId\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\"}', NULL, '2026-12-15 04:09:39.143'),
('c7bbcaca-4c2e-4b34-8b8e-2d435801319a', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'CATEGORY', 'a6f4431a-b540-45e5-86e0-219427fa7c58', '{\"code\": \"ELM\", \"name\": \"Elektronik dan Multimedia\", \"description\": null}', '{\"code\": \"ELM\", \"name\": \"Elektronik dan Multimedia\", \"description\": \"s\"}', NULL, '2026-12-03 16:38:32.489'),
('cbe823a0-6892-4dbf-ab0b-dddd09ae92fc', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'APPROVE', 'BORROWING', '0e9d5266-402d-4685-b658-2c3924a13b73', '{\"status\": \"PENDING\"}', '{\"status\": \"APPROVED\", \"approvedAt\": \"2026-12-15T14:10:55.152Z\", \"approvedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowingCode\": \"PJM-1797343836739-A67E0B\"}', NULL, '2026-12-15 14:10:55.157'),
('d165a956-b478-4d64-8e18-f52a1b1e7a58', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', '8414bce3-e0c8-4bfa-a34b-5daa058426db', '{\"name\": \"Laptop\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-002\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', '{\"name\": \"Laptop Lenovo\", \"brand\": \"Lenovo\", \"model\": \"V15\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-002\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": null, \"serialNumber\": \"123qweQW@@$432\", \"acquisitionCost\": null, \"acquisitionDate\": \"2004-12-12T00:00:00.000Z\", \"acquisitionSource\": \"hibah\"}', NULL, '2026-12-15 20:14:21.173'),
('dd44eac7-90f3-4938-b242-d9067db55be7', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'UPDATE', 'ASSET', 'c799fc99-8c5f-43f8-a342-1ace18eba354', '{\"name\": \"Laptop Lenovo\", \"brand\": \"Lenovo\", \"model\": \"ThinkPad\", \"status\": \"AVAILABLE\", \"location\": null, \"photoUrl\": null, \"assetCode\": \"INV-001\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": \"Laptop inventaris sekolah\", \"serialNumber\": \"SN-001\", \"acquisitionCost\": null, \"acquisitionDate\": null, \"acquisitionSource\": null}', '{\"name\": \"Laptop Lenovo\", \"brand\": \"Lenovo\", \"model\": \"ThinkPad\", \"status\": \"AVAILABLE\", \"location\": {\"roomId\": \"8e046826-0382-4469-9810-67d5da42eb08\", \"roomCode\": \"LAB-1\", \"roomName\": \"Lab Komputer\", \"buildingId\": \"701bfa2e-a8b4-48af-b992-bb850e76212f\", \"buildingName\": \"Gedung Barat\"}, \"photoUrl\": null, \"assetCode\": \"INV-001\", \"condition\": \"GOOD\", \"categoryId\": \"025f60ae-bb46-4ca9-9f0d-6e3906ba5605\", \"description\": \"Laptop inventaris sekolah\", \"serialNumber\": \"SN-001\", \"acquisitionCost\": null, \"acquisitionDate\": \"2026-12-16T00:00:00.000Z\", \"acquisitionSource\": null}', NULL, '2026-12-15 20:19:06.501'),
('defb9b71-6ae2-4b2f-af99-0804362cae9a', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN', 'BORROWING_ITEM', '8f02e3dc-ab38-4254-b760-7f0172fe7a2b', '{\"borrowingStatus\": \"BORROWED\", \"returnedQuantity\": 0, \"outstandingQuantity\": 1}', '{\"notes\": null, \"assetId\": \"8414bce3-e0c8-4bfa-a34b-5daa058426db\", \"assetCode\": \"INV-002\", \"assetName\": \"Laptop Lenovo\", \"borrowingId\": \"277b2035-2e34-4e69-a183-f02809ffbbb9\", \"borrowingCode\": \"PJM-1797366323029-A489AE14\", \"conditionAfter\": \"GOOD\", \"returnQuantity\": 1}', NULL, '2026-12-15 20:26:12.538'),
('df77519d-a562-4517-a70e-d39a004856f2', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'REJECT', 'BORROWING', '8434e91b-a411-4a77-aef4-3d538350f3fb', '{\"status\": \"PENDING\"}', '{\"status\": \"REJECTED\", \"processedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"borrowingCode\": \"PJM-1797343101055-B89141\", \"rejectionReason\": \"Malas\"}', NULL, '2026-12-15 13:58:54.187'),
('dfb790f1-a09f-4701-bd76-a0a571b82d5e', '2509e8b3-731c-400d-bd3c-4045370cb319', 'CREATE', 'BORROWING', '5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', NULL, '{\"items\": [{\"assetCode\": \"INV-001\", \"assetName\": \"Laptop Lenovo\", \"conditionBefore\": \"GOOD\"}], \"notes\": null, \"status\": \"PENDING\", \"purpose\": \"Untuk kegiatan praktik pembelajaran di laboratorium komputer.\", \"borrowDate\": \"2026-12-14T00:00:00.000Z\", \"borrowingCode\": \"PJM-1797193590066-50A18E\", \"expectedReturnDate\": \"2026-12-15T00:00:00.000Z\"}', NULL, '2026-12-13 20:26:30.095'),
('f46086af-d734-4785-9797-b833beb4bbf8', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'RETURN_ITEM', 'BORROWING', '5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', '{\"condition\": \"GOOD\", \"assetStatus\": \"BORROWED\"}', '{\"assetCode\": \"INV-001\", \"assetName\": \"Laptop Lenovo\", \"condition\": \"GOOD\", \"returnedAt\": \"2026-12-15T14:09:01.094Z\", \"returnedBy\": \"14810e85-624e-49f7-9d7c-e0e1a2fc24b9\", \"assetStatus\": \"AVAILABLE\", \"borrowingCode\": \"PJM-1797193590066-50A18E\", \"remainingItems\": 0, \"borrowingCompleted\": true}', NULL, '2026-12-15 14:09:01.102');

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
  `status` enum('PENDING','APPROVED','BORROWED','RETURNED','REJECTED','CANCELLED','OVERDUE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `rejection_reason` text COLLATE utf8mb4_unicode_ci,
  `borrower_details` text COLLATE utf8mb4_unicode_ci,
  `borrower_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `recorded_by` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `borrower_institution` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `borrowings`
--

INSERT INTO `borrowings` (`id`, `borrower_id`, `approved_by`, `borrowing_code`, `purpose`, `borrow_date`, `expected_return_date`, `approved_at`, `status`, `notes`, `rejection_reason`, `borrower_details`, `borrower_name`, `recorded_by`, `borrower_institution`) VALUES
('0e9d5266-402d-4685-b658-2c3924a13b73', '2509e8b3-731c-400d-bd3c-4045370cb319', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'PJM-1797343836739-A67E0B', 'lab', '2026-12-16 00:00:00.000', '2026-12-17 00:00:00.000', '2026-12-15 14:10:55.152', 'RETURNED', NULL, NULL, NULL, 'Bobby', NULL, NULL),
('277b2035-2e34-4e69-a183-f02809ffbbb9', NULL, NULL, 'PJM-1797366323029-A489AE14', 'keperluan pembelajaran', '2026-12-15 17:00:00.000', '2026-12-16 17:00:00.000', NULL, 'RETURNED', NULL, NULL, NULL, 'Akbar Rosnanda', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', NULL),
('5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', '2509e8b3-731c-400d-bd3c-4045370cb319', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'PJM-1797193590066-50A18E', 'Untuk kegiatan praktik pembelajaran di laboratorium komputer.', '2026-12-14 00:00:00.000', '2026-12-15 00:00:00.000', '2026-12-13 20:46:15.423', 'RETURNED', NULL, NULL, NULL, 'Bobby', NULL, NULL),
('8434e91b-a411-4a77-aef4-3d538350f3fb', '2509e8b3-731c-400d-bd3c-4045370cb319', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'PJM-1797343101055-B89141', 'Untuk kegiatan di lab', '2026-12-15 00:00:00.000', '2026-12-16 00:00:00.000', NULL, 'REJECTED', NULL, 'Malas', NULL, 'Bobby', NULL, NULL),
('e7507649-4635-4109-9ce2-be9897ca95dd', NULL, NULL, 'PJM-1797368417214-2D56D334', 'acara', '2026-12-15 17:00:00.000', '2026-12-16 17:00:00.000', NULL, 'RETURNED', NULL, NULL, NULL, 'Akbar Rosnanda', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', NULL);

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
  `returned_quantity` int NOT NULL DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `borrowing_items`
--

INSERT INTO `borrowing_items` (`id`, `borrowing_id`, `asset_id`, `condition_before`, `condition_after`, `returned_at`, `notes`, `quantity`, `returned_damaged_quantity`, `returned_maintenance_quantity`, `returned_quantity`) VALUES
('017f4d87-58ac-4fe9-9bb9-92eda85a6f72', 'e7507649-4635-4109-9ce2-be9897ca95dd', 'ea7a07a2-3244-44c6-b136-66bd18186250', 'GOOD', 'MINOR_DAMAGE', '2026-12-15 21:03:04.531', NULL, 4, 2, 0, 4),
('34d4391e-9c25-479f-b002-4e0ef4158f8d', '0e9d5266-402d-4685-b658-2c3924a13b73', '8414bce3-e0c8-4bfa-a34b-5daa058426db', 'GOOD', 'MINOR_DAMAGE', '2026-12-15 14:12:14.029', NULL, 1, 0, 0, 1),
('8f02e3dc-ab38-4254-b760-7f0172fe7a2b', '277b2035-2e34-4e69-a183-f02809ffbbb9', '8414bce3-e0c8-4bfa-a34b-5daa058426db', 'GOOD', 'GOOD', '2026-12-15 20:26:12.528', NULL, 1, 0, 0, 1),
('9c29dffa-9371-4204-a6e7-af56dbe70a74', '5975cf9f-efe2-4b80-b161-bca5ba1a0fa2', 'c799fc99-8c5f-43f8-a342-1ace18eba354', 'GOOD', 'GOOD', '2026-12-15 14:09:01.094', NULL, 1, 0, 0, 1),
('a01c47ee-f0f4-4c50-b4ba-70e439687078', '8434e91b-a411-4a77-aef4-3d538350f3fb', '8414bce3-e0c8-4bfa-a34b-5daa058426db', 'GOOD', NULL, NULL, NULL, 1, 0, 0, 0);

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

--
-- Dumping data for table `buildings`
--

INSERT INTO `buildings` (`id`, `name`, `code`, `description`) VALUES
('701bfa2e-a8b4-48af-b992-bb850e76212f', 'Gedung Barat', 'GD-3', NULL);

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

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `name`, `code`, `description`) VALUES
('025f60ae-bb46-4ca9-9f0d-6e3906ba5605', 'Elektronik', 'ELK', 'Peralatan elektronik sekolah'),
('9c60af62-cba9-49c5-a781-1d57ff183f6b', 'Komputer', 'KM', NULL),
('a6a4d3a0-9e1c-4141-beaa-f486d5a1357b', 'Kursi', 'K', NULL);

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
  `document_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `disposal_items`
--

CREATE TABLE `disposal_items` (
  `id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `disposal_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asset_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `condition_notes` text COLLATE utf8mb4_unicode_ci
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
  `completed_at` datetime(3) DEFAULT NULL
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
  `notes` text COLLATE utf8mb4_unicode_ci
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

--
-- Dumping data for table `rooms`
--

INSERT INTO `rooms` (`id`, `building_id`, `responsible_user_id`, `name`, `code`, `floor`, `status`, `management_unit`) VALUES
('8e046826-0382-4469-9810-67d5da42eb08', '701bfa2e-a8b4-48af-b992-bb850e76212f', '14810e85-624e-49f7-9d7c-e0e1a2fc24b9', 'Lab Komputer', 'LAB-1', 3, 'ACTIVE', 'LABORATORIUM');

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
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
('2509e8b3-731c-400d-bd3c-4045370cb319', 'Bobby', 'boby', 'skycrapper1779@gmail.com', '$2b$12$CthveBrQ5i3ddnVGI2S6eegq7/JoNX6pvFDpnw2LKxhIELPAtSR0m', 'TEACHER', 0, '2026-12-05 11:48:42.871', '2026-12-05 11:48:42.871', NULL),
('29d9e02b-ab74-46a0-9985-e64b9834b8a9', 'Sarah Jenkins', 'sarah', 'saraah@gmail.com', '$2b$12$u2zMu7J4PfgCjt0Ndi7CTexbAFE/MoEWuPbWHyze7xVNgOANC3pnO', 'TEACHER', 0, '2026-12-02 18:45:38.925', '2026-12-02 18:50:44.836', '2026-12-02 18:50:44.834'),
('b38f823d-007f-4f6c-bb97-e44277cbb4e1', 'ahyaR', 'ahyar', 'asd@asd.com', '$2b$12$vIpMIRJdXSK0YblFJfKqtefI7gU9pr0D9jQMkslefKjDxAGNKWrRK', 'KEPALA_LAB', 1, '2026-12-15 04:15:12.801', '2026-12-15 04:15:12.801', NULL);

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
('1d232fee-4297-4ccb-b909-fe1f6692bca1', '235f501e098466896dd4f1cd7a181b383fba59ab2bd6fdc3e920a07dc7fc386d', '2026-12-02 18:33:55.771', '20261126040719_init', NULL, NULL, '2026-12-02 18:33:54.262', 1),
('629ed508-f7b0-4f9a-a3f3-81b2b0b3af4f', '1455f167a4df83d412bf9c5eb4910c0abb8fdb460b8b3a2d321781373ed2fd44', '2026-12-02 18:33:55.803', '20261127022748_add_user_soft_delete', NULL, NULL, '2026-12-02 18:33:55.772', 1),
('9d086d97-6d0b-4a5d-8651-b8a8410132ec', '788ad5cc4e3eec41f760e7e4579a53c56ac3fcc1e69a75e3be78829ba5148d17', '2026-12-15 18:53:53.045', '20261215185353_add_borrower_institution', NULL, NULL, '2026-12-15 18:53:53.031', 1),
('ca7c1cac-4422-414b-b90b-efe8a9f55aa0', '4d0dac3107ad37b49f146e5b87c8de02009eb9be614455508d47523134858217', '2026-12-15 15:07:59.614', '20261215145807_update_simsarpras_structure', NULL, NULL, '2026-12-15 15:07:59.317', 1),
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
  ADD KEY `borrowing_items_returned_at_idx` (`returned_at`);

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
  ADD KEY `disposal_items_asset_id_idx` (`asset_id`);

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
  ADD KEY `maintenance_reports_status_idx` (`status`);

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
  ADD CONSTRAINT `borrowing_items_borrowing_id_fkey` FOREIGN KEY (`borrowing_id`) REFERENCES `borrowings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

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
  ADD CONSTRAINT `disposal_items_disposal_id_fkey` FOREIGN KEY (`disposal_id`) REFERENCES `disposals` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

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
  ADD CONSTRAINT `maintenance_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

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
