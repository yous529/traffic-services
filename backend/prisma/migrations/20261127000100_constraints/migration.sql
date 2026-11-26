-- Invariants that schema.prisma cannot express: CHECK constraints, conditional
-- unique indexes and the reference-number counters. They make bad states
-- impossible even if application code has a bug. When generating future
-- migrations, review the SQL so these are never dropped.
--
-- MySQL has no partial indexes: conditional uniqueness uses unique functional
-- indexes whose expression is NULL outside the constrained states (MySQL allows
-- any number of NULLs in a unique index).

-- ---------------------------------------------------------------- counters
-- Reference numbers are <year><6 digits>; licence numbers <category><8 digits>, step 7.
INSERT INTO `NumberSequence` (`name`, `value`, `step`) VALUES
  ('account', 0, 1), ('request', 0, 1), ('violation', 0, 1), ('receipt', 0, 1), ('incident', 0, 1), ('license', 400000, 7);

-- ---------------------------------------------------------------- citizens
ALTER TABLE `Citizen`
  ADD CONSTRAINT citizen_national_id_format CHECK (`nationalId` REGEXP '^[12][0-9]{11}$'),
  ADD CONSTRAINT citizen_phone_format CHECK (`phone` REGEXP '^09[0-9]{8}$'),
  ADD CONSTRAINT citizen_rejected_has_reason CHECK (`status` <> 'REJECTED' OR `rejectionReason` IS NOT NULL),
  ADD CONSTRAINT citizen_failed_logins CHECK (`failedLogins` >= 0);
-- A national number / phone belongs to at most one live account. Pending duplicates
-- may exist (the admin sees a warning); approving one fails on these indexes (409).
CREATE UNIQUE INDEX citizen_live_national_id ON `Citizen` ((CAST(CASE WHEN `status` IN ('ACTIVE', 'SUSPENDED') THEN `nationalId` END AS CHAR(12))));
CREATE UNIQUE INDEX citizen_live_phone ON `Citizen` ((CAST(CASE WHEN `status` IN ('ACTIVE', 'SUSPENDED') THEN `phone` END AS CHAR(10))));

-- ---------------------------------------------------------------- staff
ALTER TABLE `Staff` ADD CONSTRAINT staff_officer_has_unit CHECK (`kind` <> 'OFFICER' OR `unitId` IS NOT NULL);
ALTER TABLE `RolePermission` ADD CONSTRAINT role_permission_known CHECK (`permission` IN (
  'view_dashboard', 'manage_accounts', 'manage_license_requests', 'view_criminal_check', 'manage_exams',
  'manage_issuance', 'suspend_documents', 'view_violations', 'manage_incidents', 'manage_laws',
  'manage_users', 'manage_permissions', 'view_reports', 'manage_settings'));

-- ---------------------------------------------------------------- exams
-- Overbooking is impossible even if two bookings race (bookSlot also checks atomically).
ALTER TABLE `ExamSlot`
  ADD CONSTRAINT exam_slot_capacity CHECK (`capacity` > 0 AND `booked` >= 0 AND `booked` <= `capacity`),
  ADD CONSTRAINT exam_slot_time_format CHECK (`time` REGEXP '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE `ExamBooking` ADD CONSTRAINT exam_booking_result_has_time CHECK ((`result` IS NULL) = (`resultAt` IS NULL));

-- ---------------------------------------------------------------- licence requests
-- One open request per citizen and category (rejected and finished ones do not count).
CREATE UNIQUE INDEX license_request_one_open_per_category ON `LicenseRequest` ((CAST(CASE
  WHEN `status` IN ('UNDER_REVIEW', 'EYE_EXAM_SCHEDULED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED', 'DRIVING_EXAM_FAILED', 'AWAITING_ISSUANCE')
  THEN CONCAT(`citizenId`, ':', `category`) END AS CHAR(200))));
-- Each request type only visits the statuses of its own path (spec §0.7).
ALTER TABLE `LicenseRequest`
  ADD CONSTRAINT request_status_fits_type CHECK (
    (`type` = 'NEW' AND `status` <> 'ACTIVATED')
    OR (`type` = 'RENEWAL' AND `status` IN ('UNDER_REVIEW', 'REJECTED', 'ISSUED'))
    OR (`type` = 'CONVERSION' AND `status` IN ('UNDER_REVIEW', 'REJECTED', 'ACTIVATED'))),
  ADD CONSTRAINT request_rejected_has_reason CHECK (`status` <> 'REJECTED' OR `rejectionReason` IS NOT NULL),
  ADD CONSTRAINT request_conversion_has_paper_no CHECK (`type` <> 'CONVERSION' OR `paperLicenseNumber` IS NOT NULL),
  ADD CONSTRAINT request_renewal_has_licence CHECK (`type` <> 'RENEWAL' OR `renewedLicenseId` IS NOT NULL),
  ADD CONSTRAINT request_awaiting_has_date CHECK (`status` <> 'AWAITING_ISSUANCE' OR `scheduledIssueDate` IS NOT NULL),
  ADD CONSTRAINT request_contact_phone_format CHECK (`contactPhone` REGEXP '^09[0-9]{8}$');

-- A criminal record must always be explained.
ALTER TABLE `CriminalReview` ADD CONSTRAINT criminal_record_has_note CHECK (`result` <> 'HAS_RECORD' OR CHAR_LENGTH(TRIM(COALESCE(`note`, ''))) > 0);

-- ---------------------------------------------------------------- licences
-- At most one ACTIVE licence per citizen and category (renewal replaces the old one first).
CREATE UNIQUE INDEX license_one_active_per_category ON `LicenseDocument` ((CAST(CASE
  WHEN `status` = 'ACTIVE' THEN CONCAT(`citizenId`, ':', `category`) END AS CHAR(200))));
ALTER TABLE `LicenseDocument`
  ADD CONSTRAINT license_dates CHECK (`expiryDate` > `issueDate`),
  ADD CONSTRAINT license_suspended_has_reason CHECK (`status` <> 'SUSPENDED' OR `suspensionReason` IS NOT NULL);

-- ---------------------------------------------------------------- money
ALTER TABLE `LawArticle` ADD CONSTRAINT law_fine_positive CHECK (`fine` > 0);
ALTER TABLE `Violation` ADD CONSTRAINT violation_amount_positive CHECK (`amount` > 0);
ALTER TABLE `Payment` ADD CONSTRAINT payment_amount_positive CHECK (`amount` > 0);

-- ---------------------------------------------------------------- incidents
ALTER TABLE `Incident`
  ADD CONSTRAINT incident_coordinates CHECK (`lat` BETWEEN -90 AND 90 AND `lng` BETWEEN -180 AND 180),
  ADD CONSTRAINT incident_handled_has_unit CHECK (`status` = 'NEW' OR `assignedUnitId` IS NOT NULL),
  ADD CONSTRAINT incident_closed_has_note CHECK (`status` <> 'CLOSED' OR (`closeNote` IS NOT NULL AND `closedAt` IS NOT NULL)),
  ADD CONSTRAINT incident_description_length CHECK (CHAR_LENGTH(TRIM(`description`)) >= 10);

-- ---------------------------------------------------------------- files & system
ALTER TABLE `Upload` ADD CONSTRAINT upload_size CHECK (`sizeBytes` > 0 AND `sizeBytes` <= 5242880);
ALTER TABLE `UploadBlob` ADD CONSTRAINT upload_blob_size CHECK (LENGTH(`data`) > 0 AND LENGTH(`data`) <= 5242880);
ALTER TABLE `Notification` ADD CONSTRAINT notification_one_recipient CHECK (
  (`recipientType` = 'CITIZEN' AND `citizenId` IS NOT NULL AND `staffId` IS NULL)
  OR (`recipientType` = 'STAFF' AND `staffId` IS NOT NULL AND `citizenId` IS NULL));
ALTER TABLE `Settings`
  ADD CONSTRAINT settings_single_row CHECK (`id` = 1),
  ADD CONSTRAINT settings_values CHECK (
    `licenseValidityYears` >= 1 AND `minAgeA` >= 16 AND `minAgeB` >= `minAgeA` AND `retestWaitDays` >= 0
    AND `criminalCertValidityDays` > 0 AND `birthCertValidityDays` > 0);
ALTER TABLE `OtpCode` ADD CONSTRAINT otp_attempts CHECK (`attempts` >= 0);
ALTER TABLE `NumberSequence` ADD CONSTRAINT number_sequence_values CHECK (`value` >= 0 AND `step` > 0);
