-- CreateIndex
CREATE INDEX "AuditLog_actorStaffId_idx" ON "AuditLog"("actorStaffId");

-- CreateIndex
CREATE INDEX "Citizen_photoUploadId_idx" ON "Citizen"("photoUploadId");

-- CreateIndex
CREATE INDEX "CriminalReview_reviewedById_idx" ON "CriminalReview"("reviewedById");

-- CreateIndex
CREATE INDEX "ExamBooking_recordedById_idx" ON "ExamBooking"("recordedById");

-- CreateIndex
CREATE INDEX "Incident_reporterId_idx" ON "Incident"("reporterId");

-- CreateIndex
CREATE INDEX "IncidentAssignment_unitId_idx" ON "IncidentAssignment"("unitId");

-- CreateIndex
CREATE INDEX "IncidentAssignment_byStaffId_idx" ON "IncidentAssignment"("byStaffId");

-- CreateIndex
CREATE INDEX "IncidentPhoto_incidentId_idx" ON "IncidentPhoto"("incidentId");

-- CreateIndex
CREATE INDEX "IncidentPhoto_uploadId_idx" ON "IncidentPhoto"("uploadId");

-- CreateIndex
CREATE INDEX "LicenseRequest_renewedLicenseId_idx" ON "LicenseRequest"("renewedLicenseId");

-- CreateIndex
CREATE INDEX "PasswordResetToken_citizenId_idx" ON "PasswordResetToken"("citizenId");

-- CreateIndex
CREATE INDEX "Payment_citizenId_idx" ON "Payment"("citizenId");

-- CreateIndex
CREATE INDEX "RequestDocument_uploadId_idx" ON "RequestDocument"("uploadId");

-- CreateIndex
CREATE INDEX "Staff_unitId_idx" ON "Staff"("unitId");

-- CreateIndex
CREATE INDEX "Upload_citizenId_idx" ON "Upload"("citizenId");

-- CreateIndex
CREATE INDEX "Violation_articleId_idx" ON "Violation"("articleId");
