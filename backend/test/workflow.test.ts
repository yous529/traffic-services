import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addDays, clock, todayIso } from '../src/lib/dates.js';
import { processScheduled } from '../src/services/licensing.js';
import { createHarness, PNG, type Harness } from './harness.js';

let h: Harness;
let admin: string;

beforeAll(async () => {
  h = await createHarness();
  admin = await h.login('admin', 'admin', 'Admin@2026');
});
afterAll(async () => h.close());
afterEach(() => clock.reset());

/** Uploads the five documents of a NEW / RENEWAL request and returns the draft's documents array. */
async function licenceDocuments(token: string, birthIssued = addDays(todayIso(), -30)) {
  const types = ['ID_OR_PASSPORT', 'BIRTH_CERT', 'RESIDENCE_CERT', 'PERSONAL_PHOTO', 'CRIMINAL_RECORD_CERT'] as const;
  const docs = [];
  for (const type of types) {
    const up = await h.upload(token, 'REQUEST_DOCUMENT', PNG);
    expect(up.status).toBe(201);
    docs.push({
      type,
      uploadId: up.body.id as string,
      ...(type === 'BIRTH_CERT' ? { issueDate: birthIssued } : {}),
      ...(type === 'CRIMINAL_RECORD_CERT' ? { issueDate: addDays(todayIso(), -10), certificateNumber: '123456/2026' } : {}),
    });
  }
  return docs;
}

const name = { first: 'عمر', father: 'سالم', grandfather: 'علي', family: 'الشريف' };

describe('new licence: from registration to an issued, verifiable licence', () => {
  it('follows every step of spec §0.7 and the scheduler issues the licence 7 days after the driving pass', async () => {
    // 1. Register → PENDING → approved by the administration.
    const reg = await h.call('POST', '/api/v1/citizen/auth/register', {
      body: { name, nationalId: '119900101999', phone: '0919990001', birthDate: '1990-01-01', city: 'سوق الجمعة', password: 'Secret123' },
    });
    expect(reg.status).toBe(201);
    const pendingLogin = await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: '0919990001', password: 'Secret123' } });
    expect(pendingLogin.body.code).toBe('ACCOUNT_PENDING');
    const account = (await h.call('GET', '/api/v1/admin/accounts?search=0919990001', { token: admin })).body.items[0];
    expect((await h.call('POST', `/api/v1/admin/accounts/${account.id}/approve`, { token: admin })).status).toBe(204);
    const citizen = await h.login('citizen', 'عمر سالم علي الشريف', 'Secret123');

    // 2. Submit a NEW request for category B.
    const submitted = await h.call('POST', '/api/v1/citizen/requests', {
      token: citizen,
      body: { type: 'NEW', category: 'B', passportName: name, contactPhone: '0919990001', documents: await licenceDocuments(citizen) },
    });
    expect(submitted.status).toBe(201);
    expect(submitted.body.status).toBe('UNDER_REVIEW');
    const id = submitted.body.id as string;

    // A second open request for the same category is refused.
    const dup = await h.call('POST', '/api/v1/citizen/requests', {
      token: citizen,
      body: { type: 'NEW', category: 'B', passportName: name, contactPhone: '0919990001', documents: await licenceDocuments(citizen) },
    });
    expect(dup.status).toBe(409);

    // 3. Approval needs a CLEAR criminal check first.
    const today = todayIso();
    const eyeSlot = (await h.call('GET', `/api/v1/admin/exam-slots/available?type=EYE&from=${today}`, { token: admin })).body.find(
      (s: { date: string }) => s.date === today,
    );
    expect(eyeSlot).toBeTruthy();
    const early = await h.call('POST', `/api/v1/admin/license-requests/${id}/approve-eye-exam`, { token: admin, body: { slotId: eyeSlot.id } });
    expect(early.body.details.reason).toBe('CRIMINAL_CHECK_NOT_CLEAR');
    const noNote = await h.call('POST', `/api/v1/admin/license-requests/${id}/criminal-review`, { token: admin, body: { result: 'HAS_RECORD' } });
    expect(noNote.status).toBe(400);
    await h.call('POST', `/api/v1/admin/license-requests/${id}/criminal-review`, { token: admin, body: { result: 'CLEAR' } });
    const approved = await h.call('POST', `/api/v1/admin/license-requests/${id}/approve-eye-exam`, { token: admin, body: { slotId: eyeSlot.id } });
    expect(approved.body.status).toBe('EYE_EXAM_SCHEDULED');

    // 4. Eye exam passed today → driving exam booked automatically in the following week.
    const eyeResult = await h.call('POST', `/api/v1/admin/exam-bookings/${approved.body.eyeExam.id}/result`, { token: admin, body: { result: 'PASS' } });
    expect(eyeResult.body.kind).toBe('EYE_PASS_BOOKED');
    const drivingDate = eyeResult.body.drivingDate as string;
    expect(drivingDate > today).toBe(true);

    // Recording the driving result before the exam day is refused.
    const afterEye = (await h.call('GET', `/api/v1/admin/license-requests/${id}`, { token: admin })).body;
    expect(afterEye.status).toBe('DRIVING_EXAM_SCHEDULED');
    const tooEarly = await h.call('POST', `/api/v1/admin/exam-bookings/${afterEye.drivingExam.id}/result`, { token: admin, body: { result: 'PASS' } });
    expect(tooEarly.body.details.reason).toBe('EXAM_NOT_HELD_YET');

    // 5. On the exam day: driving passed → AWAITING_ISSUANCE, issue date = exam day + 7.
    clock.advanceDays(Math.round((Date.parse(drivingDate) - Date.parse(today)) / 86_400_000));
    const drive = await h.call('POST', `/api/v1/admin/exam-bookings/${afterEye.drivingExam.id}/result`, { token: admin, body: { result: 'PASS' } });
    expect(drive.body).toEqual({ kind: 'DRIVING_PASS', issueDate: addDays(drivingDate, 7) });

    // 6. Nothing happens before the date; on the date the scheduler issues the licence.
    await processScheduled(h.db);
    expect((await h.call('GET', `/api/v1/citizen/requests/${id}`, { token: citizen })).body.status).toBe('AWAITING_ISSUANCE');
    clock.advanceDays(7);
    await processScheduled(h.db);
    const issued = (await h.call('GET', `/api/v1/citizen/requests/${id}`, { token: citizen })).body;
    expect(issued.status).toBe('ISSUED');
    expect(issued.history.map((e: { status: string }) => e.status)).toEqual(['UNDER_REVIEW', 'EYE_EXAM_SCHEDULED', 'DRIVING_EXAM_SCHEDULED', 'AWAITING_ISSUANCE', 'ISSUED']);

    // 7. The licence carries a signed QR code the officer app verifies.
    const licences = (await h.call('GET', '/api/v1/citizen/licenses', { token: citizen })).body;
    expect(licences).toHaveLength(1);
    expect(licences[0]).toMatchObject({ category: 'B', status: 'ACTIVE', issueDate: addDays(drivingDate, 7) });
    const officer = await h.login('officer', '20100', 'Officer@2026');
    const lookup = await h.call('POST', '/api/v1/officer/lookup/qr', { token: officer, body: { payload: licences[0].qrPayload } });
    expect(lookup.body.result).toBe('FOUND');

    // The citizen was notified along the way.
    const notes = (await h.call('GET', '/api/v1/citizen/notifications', { token: citizen })).body.map((n: { title: string }) => n.title);
    expect(notes).toEqual(expect.arrayContaining(['اعتماد الحساب', 'موعد امتحان النظر', 'موعد امتحان القيادة', 'إصدار الرخصة']));
  });
});

describe('exam slots', () => {
  it('never overbooks: two approvals racing for the last seat → one succeeds, one gets 409', async () => {
    const date = addDays(todayIso(), 2);
    const slot = await h.call('POST', '/api/v1/admin/exam-slots', { token: admin, body: { type: 'EYE', date, time: '08:00', center: 'مركز الاختبار', capacity: 1 } });
    expect(slot.status).toBe(201);
    const list = await h.call('GET', '/api/v1/admin/license-requests?type=NEW&status=UNDER_REVIEW&pageSize=50', { token: admin });
    const clear = list.body.items.filter((r: { criminalReview?: { result: string } }) => r.criminalReview?.result === 'CLEAR').slice(0, 2);
    expect(clear).toHaveLength(2);
    const results = await Promise.all(
      clear.map((r: { id: string }) => h.call('POST', `/api/v1/admin/license-requests/${r.id}/approve-eye-exam`, { token: admin, body: { slotId: slot.body.id } })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const after = await h.db.examSlot.findUniqueOrThrow({ where: { id: slot.body.id } });
    expect(after.booked).toBe(1);
  });
});

describe('renewal', () => {
  it('replaces the old licence and issues a new ACTIVE one', async () => {
    const list = await h.call('GET', '/api/v1/admin/license-requests?type=RENEWAL&status=UNDER_REVIEW&pageSize=50', { token: admin });
    const r = list.body.items.find((x: { criminalReview?: { result: string } }) => x.criminalReview?.result === 'CLEAR');
    const done = await h.call('POST', `/api/v1/admin/license-requests/${r.id}/approve-renewal`, { token: admin });
    expect(done.body.status).toBe('ISSUED');
    const old = await h.db.licenseDocument.findUniqueOrThrow({ where: { licenseNo: r.renewedLicenseNo } });
    expect(old.status).toBe('REPLACED');
    const fresh = await h.db.licenseDocument.findUniqueOrThrow({ where: { id: done.body.issuedDocumentId } });
    expect(fresh.status).toBe('ACTIVE');
  });
});

describe('authorization', () => {
  it('applies permission changes to existing sessions immediately', async () => {
    const finance = await h.login('admin', 'finance', 'Finance@2026');
    expect((await h.call('GET', '/api/v1/admin/violations', { token: finance })).status).toBe(200);
    await h.call('PUT', '/api/v1/admin/permissions', { token: admin, body: { role: 'FINANCE_OFFICER', permission: 'view_violations', enabled: false } });
    expect((await h.call('GET', '/api/v1/admin/violations', { token: finance })).status).toBe(403);
    await h.call('PUT', '/api/v1/admin/permissions', { token: admin, body: { role: 'FINANCE_OFFICER', permission: 'view_violations', enabled: true } });
  });

  it('refuses to remove manage_permissions from the system administrator', async () => {
    const res = await h.call('PUT', '/api/v1/admin/permissions', { token: admin, body: { role: 'SYSTEM_ADMIN', permission: 'manage_permissions', enabled: false } });
    expect(res.status).toBe(409);
  });

  it('revokes a suspended officer’s token', async () => {
    const officer = await h.login('officer', '20113', 'Officer@2026');
    const staff = await h.db.staff.findUniqueOrThrow({ where: { employeeNo: '20113' } });
    await h.call('POST', `/api/v1/admin/staff/${staff.id}/status`, { token: admin, body: { status: 'SUSPENDED' } });
    expect((await h.call('GET', '/api/v1/officer/me', { token: officer })).status).toBe(401);
    await h.call('POST', `/api/v1/admin/staff/${staff.id}/status`, { token: admin, body: { status: 'ACTIVE' } });
  });
});

describe('input rules', () => {
  it('rejects files that are not images or PDFs, and oversized files', async () => {
    const citizen = await h.login('citizen', '0912345678', 'Test1234');
    const text = await h.upload(citizen, 'REQUEST_DOCUMENT', Buffer.from('just text, renamed to .png'));
    expect(text.status).toBe(415);
    expect(text.body.code).toBe('BAD_FILE_TYPE');
    const big = await h.upload(citizen, 'REQUEST_DOCUMENT', Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]));
    expect(big.status).toBe(413);
  });

  it('rejects a birth certificate older than the validity period', async () => {
    const citizen = await h.login('citizen', '0921111111', 'Test1234');
    const res = await h.call('POST', '/api/v1/citizen/requests', {
      token: citizen,
      body: {
        type: 'NEW',
        category: 'B',
        passportName: { first: 'أحمد', father: 'محمد', grandfather: 'علي', family: 'الترهوني' },
        contactPhone: '0921111111',
        documents: await licenceDocuments(citizen, addDays(todayIso(), -400)),
      },
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields)).toContain('documents.BIRTH_CERT.issueDate');
  });

  it('locks a citizen account after five wrong passwords', async () => {
    for (let i = 4; i >= 1; i -= 1) {
      const res = await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: '0942222222', password: 'wrong-1' } });
      expect(res.body.details.attemptsLeft).toBe(i);
    }
    const locked = await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: '0942222222', password: 'wrong-1' } });
    expect(locked.body.code).toBe('LOCKED');
    const evenCorrect = await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: '0942222222', password: 'Test1234' } });
    expect(evenCorrect.body.code).toBe('LOCKED');
  });

  it('resets a password with the SMS code and revokes old tokens', async () => {
    const old = await h.login('citizen', '0921111111', 'Test1234');
    expect((await h.call('POST', '/api/v1/citizen/auth/password/otp', { body: { phone: '0921111111' } })).status).toBe(204);
    const wrong = await h.call('POST', '/api/v1/citizen/auth/password/verify', { body: { phone: '0921111111', code: '000000' } });
    expect(wrong.body.code).toBe('WRONG_CODE');
    const ok = await h.call('POST', '/api/v1/citizen/auth/password/verify', { body: { phone: '0921111111', code: '123456' } });
    const reset = await h.call('POST', '/api/v1/citizen/auth/password/reset', { body: { resetToken: ok.body.resetToken, newPassword: 'NewPass123' } });
    expect(reset.status).toBe(204);
    expect((await h.call('GET', '/api/v1/citizen/me', { token: old })).status).toBe(401);
    await h.login('citizen', '0921111111', 'NewPass123');
    const reuse = await h.call('POST', '/api/v1/citizen/auth/password/reset', { body: { resetToken: ok.body.resetToken, newPassword: 'Other1234' } });
    expect(reuse.status).toBe(401);
  });
});
