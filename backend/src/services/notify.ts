import type { DbOrTx } from '../db.js';

/** Which preference switch governs a citizen notification (account notices are always sent). */
export type CitizenTopic = 'account' | 'requests' | 'exams' | 'violations';

/**
 * In-app notifications, written in the same transaction as the change they
 * describe. SMS is not wired (no provider in scope); templates live in Settings.
 */
export async function notifyCitizen(
  db: DbOrTx,
  citizenId: string,
  topic: CitizenTopic,
  message: { title: string; body: string; route: string },
): Promise<void> {
  if (topic !== 'account') {
    const prefs = await db.citizen.findUnique({
      where: { id: citizenId },
      select: { prefRequests: true, prefExams: true, prefViolations: true },
    });
    if (!prefs) return;
    const allowed = topic === 'requests' ? prefs.prefRequests : topic === 'exams' ? prefs.prefExams : prefs.prefViolations;
    if (!allowed) return;
  }
  await db.notification.create({ data: { recipientType: 'CITIZEN', citizenId, ...message } });
}

/** Notifies every active employee whose role holds `permission`. */
export async function notifyStaffWith(
  db: DbOrTx,
  permission: string,
  message: { title: string; body: string; route: string },
): Promise<void> {
  const roles = (await db.rolePermission.findMany({ where: { permission }, select: { role: true } })).map((r) => r.role);
  if (roles.length === 0) return;
  const staff = await db.staff.findMany({ where: { role: { in: roles }, status: 'ACTIVE', kind: 'EMPLOYEE' }, select: { id: true } });
  if (staff.length === 0) return;
  await db.notification.createMany({ data: staff.map((s) => ({ recipientType: 'STAFF' as const, staffId: s.id, ...message })) });
}

export async function audit(
  db: DbOrTx,
  actorStaffId: string | null,
  action: string,
  entity: string,
  entityId: string,
  data?: Record<string, unknown>,
): Promise<void> {
  await db.auditLog.create({ data: { actorStaffId, action, entity, entityId, ...(data ? { data: data as object } : {}) } });
}

/** Arabic notification texts (the apps translate codes; these are user-facing messages). */
export const messages = {
  accountApproved: (requestNo: string) => ({
    title: 'اعتماد الحساب',
    body: `تم اعتماد حسابك. رقم الطلب ${requestNo}. يمكنك الآن تسجيل الدخول.`,
    route: '/home',
  }),
  requestRejected: (requestId: string, requestNo: string) => ({
    title: 'رفض الطلب',
    body: `تم رفض الطلب رقم ${requestNo}. افتح الطلب لمعرفة السبب وتصحيحه.`,
    route: `/requests/${requestId}`,
  }),
  eyeExamScheduled: (requestId: string, requestNo: string, date: string) => ({
    title: 'موعد امتحان النظر',
    body: `تم تحديد موعد امتحان النظر بتاريخ ${date} للطلب رقم ${requestNo}.`,
    route: `/requests/${requestId}`,
  }),
  drivingExamScheduled: (requestId: string, requestNo: string, date: string) => ({
    title: 'موعد امتحان القيادة',
    body: `تم حجز امتحان القيادة بتاريخ ${date} للطلب رقم ${requestNo}.`,
    route: `/requests/${requestId}`,
  }),
  examFailed: (requestNo: string, retryFrom: string) => ({
    title: 'نتيجة الامتحان',
    body: `لم تجتز الامتحان للطلب رقم ${requestNo}. يمكنك إعادة الامتحان ابتداءً من ${retryFrom}.`,
    route: '/exams',
  }),
  drivingPassed: (requestId: string, issueDate: string) => ({
    title: 'اجتياز امتحان القيادة',
    body: `مبروك! اجتزت امتحان القيادة، وستصدر رخصتك بتاريخ ${issueDate}.`,
    route: `/requests/${requestId}`,
  }),
  licenseIssued: () => ({ title: 'إصدار الرخصة', body: 'صدرت رخصتك الرقمية. يمكنك إبرازها من التطبيق.', route: '/records' }),
  licenseActivated: () => ({ title: 'تفعيل الرخصة', body: 'تم تفعيل رخصتك الرقمية بعد مراجعة الرخصة الورقية.', route: '/records' }),
  licenseSuspended: () => ({ title: 'إيقاف الرخصة', body: 'تم إيقاف رخصتك. للاستفسار تواصل مع الإدارة.', route: '/records' }),
  newViolation: (violationId: string, title: string) => ({
    title: 'مخالفة جديدة',
    body: `سُجّلت عليك مخالفة: ${title}.`,
    route: `/violations/${violationId}`,
  }),
  staffNewAccount: (citizenId: string, name: string) => ({
    title: 'طلب حساب جديد',
    body: `طلب حساب من ${name} بانتظار الاعتماد.`,
    route: `/accounts?id=${citizenId}`,
  }),
  staffNewRequest: (requestId: string, requestNo: string) => ({
    title: 'طلب رخصة قيد المراجعة',
    body: `الطلب رقم ${requestNo} بانتظار المراجعة.`,
    route: `/licenses?id=${requestId}`,
  }),
  staffNoUnitAvailable: (incidentId: string, incidentNo: string) => ({
    title: 'بلاغ بلا دورية متاحة',
    body: `البلاغ رقم ${incidentNo} لم يُسند: لا توجد دورية متاحة الآن. سيُعاد المحاولة تلقائياً كل دقيقة.`,
    route: `/incidents?id=${incidentId}`,
  }),
  staffNewCorrection: (name: string) => ({
    title: 'طلب تصحيح بيانات',
    body: `${name} طلب تصحيح بياناته الشخصية.`,
    route: '/accounts?tab=corrections',
  }),
  staffExamPostponed: (requestId: string, requestNo: string) => ({
    title: 'تأجيل موعد امتحان',
    body: `أجّل المواطن موعد امتحان الطلب رقم ${requestNo}، ويحتاج موعداً جديداً.`,
    route: `/exams?request=${requestId}`,
  }),
  correctionApproved: () => ({ title: 'تصحيح البيانات', body: 'تم اعتماد طلب تصحيح بياناتك.', route: '/account' }),
  correctionRejected: (reason: string) => ({ title: 'تصحيح البيانات', body: `تم رفض طلب تصحيح البيانات: ${reason}`, route: '/account' }),
  examPostponed: (requestId: string) => ({
    title: 'تأجيل الموعد',
    body: 'تم إلغاء موعد الامتحان بناءً على طلبك، وستحدد الإدارة موعداً جديداً قريباً.',
    route: `/requests/${requestId}`,
  }),
  staffNewIncident: (incidentId: string, incidentNo: string, label: string) => ({
    title: 'بلاغ حادث جديد',
    body: `ورد بلاغ رقم ${incidentNo} في ${label}.`,
    route: `/incidents?id=${incidentId}`,
  }),
};

/** `2026-11-25` → `25/11/2026` for message bodies (spec §0 date format). */
export const displayDate = (iso: string) => iso.split('-').reverse().join('/');
