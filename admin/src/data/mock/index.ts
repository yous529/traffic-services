import type { Repositories } from '../repositories';
import type { MockDb } from './db';
import { createSeed } from './seed';
import { createDocumentRepository, createExamRepository, createLicenseRequestRepository } from './licensing';
import { createAuthRepository, createUserRepository } from './people';
import { createIncidentRepository, createLawRepository, createViolationRepository } from './operations';
import { createNotificationRepository, createReportRepository, createSettingsRepository } from './system';

/** Builds every repository over one shared in-memory database. */
export function createMockRepositories(db: MockDb = createSeed()): Repositories {
  return {
    auth: createAuthRepository(db),
    users: createUserRepository(db),
    licenseRequests: createLicenseRequestRepository(db),
    exams: createExamRepository(db),
    documents: createDocumentRepository(db),
    violations: createViolationRepository(db),
    incidents: createIncidentRepository(db),
    laws: createLawRepository(db),
    settings: createSettingsRepository(db),
    reports: createReportRepository(db),
    notifications: createNotificationRepository(db),
  };
}

export { mockConfig, setMockMode, type MockMode } from './config';
