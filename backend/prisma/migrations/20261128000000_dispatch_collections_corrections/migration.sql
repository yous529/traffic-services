-- AlterTable
ALTER TABLE `Citizen` ADD COLUMN `suspendedAt` DATETIME(3) NULL,
    ADD COLUMN `suspensionReason` VARCHAR(500) NULL;

-- AlterTable
ALTER TABLE `ExamBooking` ADD COLUMN `cancelledAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `IncidentAssignment` ADD COLUMN `distanceKm` DOUBLE NULL,
    ADD COLUMN `reason` VARCHAR(500) NULL;

-- AlterTable
ALTER TABLE `Settings` ADD COLUMN `paymentGraceDays` INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE `Unit` ADD COLUMN `status` ENUM('AVAILABLE', 'BUSY', 'OFF_DUTY') NOT NULL DEFAULT 'AVAILABLE',
    ADD COLUMN `statusChangedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- CreateTable
CREATE TABLE `ProfileCorrection` (
    `id` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NOT NULL,
    `firstName` VARCHAR(191) NULL,
    `fatherName` VARCHAR(191) NULL,
    `grandfatherName` VARCHAR(191) NULL,
    `familyName` VARCHAR(191) NULL,
    `nationalId` VARCHAR(191) NULL,
    `birthDate` DATE NULL,
    `reason` VARCHAR(500) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `rejectionReason` VARCHAR(500) NULL,
    `reviewedById` VARCHAR(191) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProfileCorrection_citizenId_createdAt_idx`(`citizenId`, `createdAt`),
    INDEX `ProfileCorrection_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `ProfileCorrection_reviewedById_idx`(`reviewedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProfileCorrection` ADD CONSTRAINT `ProfileCorrection_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProfileCorrection` ADD CONSTRAINT `ProfileCorrection_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `Staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- ---------------------------------------------------------------- hand-written
-- New permission for collections (suspending accounts over overdue violations).
ALTER TABLE `RolePermission` DROP CHECK role_permission_known;
ALTER TABLE `RolePermission` ADD CONSTRAINT role_permission_known CHECK (`permission` IN (
  'view_dashboard', 'manage_accounts', 'manage_license_requests', 'view_criminal_check', 'manage_exams',
  'manage_issuance', 'suspend_documents', 'view_violations', 'manage_collections', 'manage_incidents', 'manage_laws',
  'manage_users', 'manage_permissions', 'view_reports', 'manage_settings'));
INSERT IGNORE INTO `RolePermission` (`role`, `permission`) VALUES ('SYSTEM_ADMIN', 'manage_collections'), ('FINANCE_OFFICER', 'manage_collections');

ALTER TABLE `Citizen` ADD CONSTRAINT citizen_suspended_has_reason CHECK (`status` <> 'SUSPENDED' OR `suspensionReason` IS NOT NULL OR `suspendedAt` IS NULL);
ALTER TABLE `Settings` ADD CONSTRAINT settings_grace_days CHECK (`paymentGraceDays` BETWEEN 1 AND 365);
ALTER TABLE `IncidentAssignment` ADD CONSTRAINT assignment_manual_has_reason CHECK (`manual` = FALSE OR CHAR_LENGTH(TRIM(COALESCE(`reason`, ''))) > 0);
ALTER TABLE `ProfileCorrection`
  ADD CONSTRAINT correction_national_id_format CHECK (`nationalId` IS NULL OR `nationalId` REGEXP '^[12][0-9]{11}$'),
  ADD CONSTRAINT correction_rejected_has_reason CHECK (`status` <> 'REJECTED' OR `rejectionReason` IS NOT NULL),
  ADD CONSTRAINT correction_changes_something CHECK (
    `firstName` IS NOT NULL OR `fatherName` IS NOT NULL OR `grandfatherName` IS NOT NULL OR `familyName` IS NOT NULL
    OR `nationalId` IS NOT NULL OR `birthDate` IS NOT NULL);
