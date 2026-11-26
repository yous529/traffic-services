-- CreateTable
CREATE TABLE `Citizen` (
    `id` VARCHAR(191) NOT NULL,
    `requestNo` VARCHAR(191) NOT NULL,
    `firstName` VARCHAR(191) NOT NULL,
    `fatherName` VARCHAR(191) NOT NULL,
    `grandfatherName` VARCHAR(191) NOT NULL,
    `familyName` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `nationalId` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `birthDate` DATE NOT NULL,
    `city` VARCHAR(191) NOT NULL,
    `photoUploadId` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `sessionVersion` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED') NOT NULL DEFAULT 'PENDING',
    `rejectionReason` VARCHAR(500) NULL,
    `failedLogins` INTEGER NOT NULL DEFAULT 0,
    `lockedUntil` DATETIME(3) NULL,
    `prefRequests` BOOLEAN NOT NULL DEFAULT true,
    `prefExams` BOOLEAN NOT NULL DEFAULT true,
    `prefViolations` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Citizen_requestNo_key`(`requestNo`),
    INDEX `Citizen_nationalId_idx`(`nationalId`),
    INDEX `Citizen_phone_idx`(`phone`),
    INDEX `Citizen_fullName_idx`(`fullName`),
    INDEX `Citizen_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Citizen_photoUploadId_idx`(`photoUploadId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Unit` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `city` VARCHAR(191) NOT NULL,
    `lat` DOUBLE NOT NULL,
    `lng` DOUBLE NOT NULL,

    UNIQUE INDEX `Unit_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Staff` (
    `id` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NOT NULL,
    `employeeNo` VARCHAR(191) NOT NULL,
    `kind` ENUM('OFFICER', 'EMPLOYEE') NOT NULL,
    `role` ENUM('SYSTEM_ADMIN', 'LICENSE_OFFICER', 'EXAM_OFFICER', 'OPERATIONS_OFFICER', 'FINANCE_OFFICER', 'TRAFFIC_OFFICER') NOT NULL,
    `unitId` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NOT NULL,
    `status` ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `passwordHash` VARCHAR(191) NOT NULL,
    `sessionVersion` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Staff_username_key`(`username`),
    UNIQUE INDEX `Staff_employeeNo_key`(`employeeNo`),
    INDEX `Staff_unitId_idx`(`unitId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RolePermission` (
    `role` ENUM('SYSTEM_ADMIN', 'LICENSE_OFFICER', 'EXAM_OFFICER', 'OPERATIONS_OFFICER', 'FINANCE_OFFICER', 'TRAFFIC_OFFICER') NOT NULL,
    `permission` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`role`, `permission`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Center` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Center_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LicenseRequest` (
    `id` VARCHAR(191) NOT NULL,
    `requestNo` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NOT NULL,
    `type` ENUM('NEW', 'RENEWAL', 'CONVERSION') NOT NULL,
    `category` ENUM('A', 'B') NOT NULL,
    `status` ENUM('UNDER_REVIEW', 'REJECTED', 'EYE_EXAM_SCHEDULED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED', 'DRIVING_EXAM_FAILED', 'AWAITING_ISSUANCE', 'ISSUED', 'ACTIVATED') NOT NULL DEFAULT 'UNDER_REVIEW',
    `passportFirst` VARCHAR(191) NOT NULL,
    `passportFather` VARCHAR(191) NOT NULL,
    `passportGrandfather` VARCHAR(191) NOT NULL,
    `passportFamily` VARCHAR(191) NOT NULL,
    `contactPhone` VARCHAR(191) NOT NULL,
    `paperLicenseNumber` VARCHAR(191) NULL,
    `renewedLicenseId` VARCHAR(191) NULL,
    `rejectionReason` VARCHAR(500) NULL,
    `scheduledIssueDate` DATE NULL,
    `pendingExamType` ENUM('EYE', 'DRIVING') NULL,
    `retryAvailableFrom` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LicenseRequest_requestNo_key`(`requestNo`),
    INDEX `LicenseRequest_citizenId_createdAt_idx`(`citizenId`, `createdAt`),
    INDEX `LicenseRequest_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `LicenseRequest_scheduledIssueDate_idx`(`scheduledIssueDate`),
    INDEX `LicenseRequest_renewedLicenseId_idx`(`renewedLicenseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Upload` (
    `id` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NULL,
    `purpose` ENUM('REQUEST_DOCUMENT', 'INCIDENT_PHOTO', 'PROFILE_PHOTO') NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `sha256` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Upload_citizenId_idx`(`citizenId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UploadBlob` (
    `uploadId` VARCHAR(191) NOT NULL,
    `data` LONGBLOB NOT NULL,

    PRIMARY KEY (`uploadId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RequestDocument` (
    `id` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NOT NULL,
    `fileType` ENUM('ID_OR_PASSPORT', 'BIRTH_CERT', 'RESIDENCE_CERT', 'PERSONAL_PHOTO', 'CRIMINAL_RECORD_CERT', 'PAPER_LICENSE') NOT NULL,
    `uploadId` VARCHAR(191) NOT NULL,
    `issueDate` DATE NULL,
    `certificateNumber` VARCHAR(191) NULL,

    INDEX `RequestDocument_uploadId_idx`(`uploadId`),
    UNIQUE INDEX `RequestDocument_requestId_fileType_key`(`requestId`, `fileType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CriminalReview` (
    `requestId` VARCHAR(191) NOT NULL,
    `result` ENUM('CLEAR', 'HAS_RECORD') NOT NULL,
    `note` TEXT NULL,
    `reviewedById` VARCHAR(191) NOT NULL,
    `reviewedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CriminalReview_reviewedById_idx`(`reviewedById`),
    PRIMARY KEY (`requestId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StatusHistory` (
    `id` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NOT NULL,
    `status` ENUM('UNDER_REVIEW', 'REJECTED', 'EYE_EXAM_SCHEDULED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED', 'DRIVING_EXAM_FAILED', 'AWAITING_ISSUANCE', 'ISSUED', 'ACTIVATED') NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `actorType` ENUM('CITIZEN', 'STAFF', 'SYSTEM') NOT NULL,
    `actorName` VARCHAR(191) NOT NULL DEFAULT '',
    `note` VARCHAR(500) NULL,

    INDEX `StatusHistory_requestId_at_idx`(`requestId`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExamSlot` (
    `id` VARCHAR(191) NOT NULL,
    `type` ENUM('EYE', 'DRIVING') NOT NULL,
    `date` DATE NOT NULL,
    `time` VARCHAR(191) NOT NULL,
    `center` VARCHAR(191) NOT NULL,
    `capacity` INTEGER NOT NULL,
    `booked` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ExamSlot_type_date_idx`(`type`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExamBooking` (
    `id` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NOT NULL,
    `slotId` VARCHAR(191) NOT NULL,
    `type` ENUM('EYE', 'DRIVING') NOT NULL,
    `result` ENUM('PASS', 'FAIL', 'ABSENT') NULL,
    `resultAt` DATETIME(3) NULL,
    `recordedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ExamBooking_requestId_idx`(`requestId`),
    INDEX `ExamBooking_slotId_idx`(`slotId`),
    INDEX `ExamBooking_recordedById_idx`(`recordedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LicenseDocument` (
    `id` VARCHAR(191) NOT NULL,
    `licenseNo` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NOT NULL,
    `category` ENUM('A', 'B') NOT NULL,
    `issueDate` DATE NOT NULL,
    `expiryDate` DATE NOT NULL,
    `status` ENUM('ACTIVE', 'EXPIRED', 'REPLACED', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `source` ENUM('NEW', 'RENEWAL', 'CONVERSION') NOT NULL,
    `requestId` VARCHAR(191) NULL,
    `suspensionReason` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `LicenseDocument_licenseNo_key`(`licenseNo`),
    UNIQUE INDEX `LicenseDocument_requestId_key`(`requestId`),
    INDEX `LicenseDocument_citizenId_idx`(`citizenId`),
    INDEX `LicenseDocument_status_expiryDate_idx`(`status`, `expiryDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LawArticle` (
    `id` VARCHAR(191) NOT NULL,
    `number` INTEGER NOT NULL,
    `topic` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `text` TEXT NOT NULL,
    `fine` DECIMAL(12, 3) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `LawArticle_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Violation` (
    `id` VARCHAR(191) NOT NULL,
    `violationNo` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NULL,
    `nationalId` VARCHAR(191) NOT NULL,
    `holderName` JSON NOT NULL,
    `licenseNo` VARCHAR(191) NULL,
    `plateNo` VARCHAR(191) NULL,
    `articleId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 3) NOT NULL,
    `status` ENUM('UNPAID', 'PAID') NOT NULL DEFAULT 'UNPAID',
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lat` DOUBLE NULL,
    `lng` DOUBLE NULL,
    `locationLabel` VARCHAR(191) NOT NULL,
    `officerId` VARCHAR(191) NULL,
    `notes` VARCHAR(500) NOT NULL DEFAULT '',

    UNIQUE INDEX `Violation_violationNo_key`(`violationNo`),
    INDEX `Violation_citizenId_at_idx`(`citizenId`, `at`),
    INDEX `Violation_nationalId_idx`(`nationalId`),
    INDEX `Violation_status_at_idx`(`status`, `at`),
    INDEX `Violation_officerId_at_idx`(`officerId`, `at`),
    INDEX `Violation_articleId_idx`(`articleId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `receiptNo` VARCHAR(191) NOT NULL,
    `violationId` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NULL,
    `amount` DECIMAL(12, 3) NOT NULL,
    `paidAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `idempotencyKey` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Payment_receiptNo_key`(`receiptNo`),
    UNIQUE INDEX `Payment_violationId_key`(`violationId`),
    UNIQUE INDEX `Payment_idempotencyKey_key`(`idempotencyKey`),
    INDEX `Payment_paidAt_idx`(`paidAt`),
    INDEX `Payment_citizenId_idx`(`citizenId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Incident` (
    `id` VARCHAR(191) NOT NULL,
    `incidentNo` VARCHAR(191) NOT NULL,
    `reporterId` VARCHAR(191) NULL,
    `description` TEXT NOT NULL,
    `hasInjuries` BOOLEAN NOT NULL,
    `lat` DOUBLE NOT NULL,
    `lng` DOUBLE NOT NULL,
    `locationLabel` VARCHAR(191) NOT NULL,
    `status` ENUM('NEW', 'IN_PROGRESS', 'CLOSED') NOT NULL DEFAULT 'NEW',
    `assignedUnitId` VARCHAR(191) NULL,
    `closeNote` TEXT NULL,
    `closedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Incident_incidentNo_key`(`incidentNo`),
    INDEX `Incident_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Incident_assignedUnitId_status_idx`(`assignedUnitId`, `status`),
    INDEX `Incident_reporterId_idx`(`reporterId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IncidentPhoto` (
    `id` VARCHAR(191) NOT NULL,
    `incidentId` VARCHAR(191) NOT NULL,
    `uploadId` VARCHAR(191) NOT NULL,

    INDEX `IncidentPhoto_incidentId_idx`(`incidentId`),
    INDEX `IncidentPhoto_uploadId_idx`(`uploadId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IncidentAssignment` (
    `id` VARCHAR(191) NOT NULL,
    `incidentId` VARCHAR(191) NOT NULL,
    `unitId` VARCHAR(191) NOT NULL,
    `byStaffId` VARCHAR(191) NULL,
    `manual` BOOLEAN NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `IncidentAssignment_incidentId_at_idx`(`incidentId`, `at`),
    INDEX `IncidentAssignment_unitId_idx`(`unitId`),
    INDEX `IncidentAssignment_byStaffId_idx`(`byStaffId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `licenseValidityYears` INTEGER NOT NULL,
    `minAgeA` INTEGER NOT NULL,
    `minAgeB` INTEGER NOT NULL,
    `retestWaitDays` INTEGER NOT NULL,
    `criminalCertValidityDays` INTEGER NOT NULL,
    `birthCertValidityDays` INTEGER NOT NULL,
    `emergencyNumber` VARCHAR(191) NOT NULL,
    `contactNumber` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SmsTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` VARCHAR(500) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `recipientType` ENUM('CITIZEN', 'STAFF') NOT NULL,
    `citizenId` VARCHAR(191) NULL,
    `staffId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` VARCHAR(1000) NOT NULL,
    `route` VARCHAR(191) NOT NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_citizenId_createdAt_idx`(`citizenId`, `createdAt`),
    INDEX `Notification_staffId_createdAt_idx`(`staffId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OtpCode` (
    `id` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `codeHash` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `consumedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `OtpCode_phone_createdAt_idx`(`phone`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PasswordResetToken` (
    `tokenHash` VARCHAR(191) NOT NULL,
    `citizenId` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,

    INDEX `PasswordResetToken_citizenId_idx`(`citizenId`),
    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `actorStaffId` VARCHAR(191) NULL,
    `action` VARCHAR(64) NOT NULL,
    `entity` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `data` JSON NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_entity_entityId_idx`(`entity`, `entityId`),
    INDEX `AuditLog_at_idx`(`at`),
    INDEX `AuditLog_actorStaffId_idx`(`actorStaffId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NumberSequence` (
    `name` VARCHAR(32) NOT NULL,
    `value` BIGINT NOT NULL,
    `step` INTEGER NOT NULL DEFAULT 1,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Citizen` ADD CONSTRAINT `Citizen_photoUploadId_fkey` FOREIGN KEY (`photoUploadId`) REFERENCES `Upload`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Staff` ADD CONSTRAINT `Staff_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `Unit`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `LicenseRequest` ADD CONSTRAINT `LicenseRequest_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LicenseRequest` ADD CONSTRAINT `LicenseRequest_renewedLicenseId_fkey` FOREIGN KEY (`renewedLicenseId`) REFERENCES `LicenseDocument`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `Upload` ADD CONSTRAINT `Upload_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UploadBlob` ADD CONSTRAINT `UploadBlob_uploadId_fkey` FOREIGN KEY (`uploadId`) REFERENCES `Upload`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RequestDocument` ADD CONSTRAINT `RequestDocument_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `LicenseRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RequestDocument` ADD CONSTRAINT `RequestDocument_uploadId_fkey` FOREIGN KEY (`uploadId`) REFERENCES `Upload`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CriminalReview` ADD CONSTRAINT `CriminalReview_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `LicenseRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CriminalReview` ADD CONSTRAINT `CriminalReview_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `Staff`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StatusHistory` ADD CONSTRAINT `StatusHistory_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `LicenseRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExamBooking` ADD CONSTRAINT `ExamBooking_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `LicenseRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExamBooking` ADD CONSTRAINT `ExamBooking_slotId_fkey` FOREIGN KEY (`slotId`) REFERENCES `ExamSlot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExamBooking` ADD CONSTRAINT `ExamBooking_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `Staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LicenseDocument` ADD CONSTRAINT `LicenseDocument_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LicenseDocument` ADD CONSTRAINT `LicenseDocument_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `LicenseRequest`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Violation` ADD CONSTRAINT `Violation_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Violation` ADD CONSTRAINT `Violation_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `LawArticle`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Violation` ADD CONSTRAINT `Violation_officerId_fkey` FOREIGN KEY (`officerId`) REFERENCES `Staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_violationId_fkey` FOREIGN KEY (`violationId`) REFERENCES `Violation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Incident` ADD CONSTRAINT `Incident_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `Citizen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Incident` ADD CONSTRAINT `Incident_assignedUnitId_fkey` FOREIGN KEY (`assignedUnitId`) REFERENCES `Unit`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `IncidentPhoto` ADD CONSTRAINT `IncidentPhoto_incidentId_fkey` FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentPhoto` ADD CONSTRAINT `IncidentPhoto_uploadId_fkey` FOREIGN KEY (`uploadId`) REFERENCES `Upload`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentAssignment` ADD CONSTRAINT `IncidentAssignment_incidentId_fkey` FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentAssignment` ADD CONSTRAINT `IncidentAssignment_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `Unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentAssignment` ADD CONSTRAINT `IncidentAssignment_byStaffId_fkey` FOREIGN KEY (`byStaffId`) REFERENCES `Staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `Staff`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `PasswordResetToken` ADD CONSTRAINT `PasswordResetToken_citizenId_fkey` FOREIGN KEY (`citizenId`) REFERENCES `Citizen`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorStaffId_fkey` FOREIGN KEY (`actorStaffId`) REFERENCES `Staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

