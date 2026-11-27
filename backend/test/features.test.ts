import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addDays, clock, todayIso } from '../src/lib/dates.js';
import { createHarness, type Harness } from './harness.js';

let h: Harness;
let admin: string;

beforeAll(async () => {
  h = await createHarness();
  admin = await h.login('admin', 'admin', 'Admin@2026');
});
afterAll(async () => h.close());
afterEach(() => clock.reset());

const report = (token: string, lat: number, lng: number) =>
  h.call('POST', '/api/v1/citizen/incidents', { token, body: { lat, lng, description: 'تصادم بين سيارتين عند التقاطع', hasInjuries: false } });

describe('service area: Tripoli only', () => {
  it('refuses incidents outside Tripoli and names locations after the nearest area', async () => {
    const citizen = await h.login('citizen', '0912345678', 'Test1234');
    const benghazi = await report(citizen, 32.1167, 20.0667);
    expect(benghazi.status).toBe(400);
    expect(benghazi.body.details.reason).toBe('OUTSIDE_SERVICE_AREA');
    const ok = await report(citizen, 32.8429, 13.1872);
    expect(ok.status).toBe(201);
    const incident = (await h.call('GET', `/api/v1/admin/incidents/${ok.body.id}`, { token: admin })).body;
    expect(incident.locationLabel.startsWith('أبو سليم — ')).toBe(true);
  });

  it('only accepts Tripoli areas at registration', async () => {
    const res = await h.call('POST', '/api/v1/citizen/auth/register', {
      body: { name: { first: 'علي', father: 'سالم', grandfather: 'محمد', family: 'الزوي' }, nationalId: '119910202020', phone: '0919990099', birthDate: '1991-02-02', city: 'بنغازي', password: 'Secret123' },
    });
    expect(res.status).toBe(400);
  });
});

describe('automatic dispatch with operator override', () => {
  it('assigns a new report instantly to the nearest AVAILABLE unit, skipping busy and off-duty ones', async () => {
    const units = (await h.call('GET', '/api/v1/admin/units', { token: admin })).body as { id: string; name: string; status: string }[];
    const qasr = units.find((u) => u.name === 'دورية قصر بن غشير')!;
    await h.call('PUT', `/api/v1/admin/units/${qasr.id}/status`, { token: admin, body: { status: 'AVAILABLE' } });
    const citizen = await h.login('citizen', '0912345678', 'Test1234');
    const res = await report(citizen, 32.7012, 13.1772); // Qasr Bin Ghashir
    let incident = (await h.call('GET', `/api/v1/admin/incidents/${res.body.id}`, { token: admin })).body;
    expect(incident.assignedUnitName).toBe('دورية قصر بن غشير');
    expect(incident.assignmentLog[0]).toMatchObject({ manual: false });
    expect(incident.assignmentLog[0].reason).toContain('إسناد آلي');

    // Same place, but that unit is now off duty: the next nearest available unit gets it.
    await h.call('PUT', `/api/v1/admin/units/${qasr.id}/status`, { token: admin, body: { status: 'OFF_DUTY' } });
    const second = await report(citizen, 32.7012, 13.1772);
    incident = (await h.call('GET', `/api/v1/admin/incidents/${second.body.id}`, { token: admin })).body;
    expect(incident.assignedUnitName).not.toBe('دورية قصر بن غشير');
    const candidates = (await h.call('GET', `/api/v1/admin/incidents/${second.body.id}/candidates`, { token: admin })).body;
    expect(candidates.at(-1).status).toBe('OFF_DUTY');
    expect(candidates.find((c: { recommended: boolean }) => c.recommended).status).toBe('AVAILABLE');
    await h.call('PUT', `/api/v1/admin/units/${qasr.id}/status`, { token: admin, body: { status: 'AVAILABLE' } });
  });

  it('requires a reason to override, logs it, and the officer of the new unit sees the incident', async () => {
    const citizen = await h.login('citizen', '0912345678', 'Test1234');
    const res = await report(citizen, 32.8948, 13.2361); // Souq al Jumaa
    const units = (await h.call('GET', '/api/v1/admin/units', { token: admin })).body as { id: string; name: string }[];
    const target = units.find((u) => u.name === 'دورية أبو سليم')!;
    const noReason = await h.call('POST', `/api/v1/admin/incidents/${res.body.id}/reassign`, { token: admin, body: { unitId: target.id, reason: '' } });
    expect(noReason.status).toBe(400);
    const done = await h.call('POST', `/api/v1/admin/incidents/${res.body.id}/reassign`, {
      token: admin,
      body: { unitId: target.id, reason: 'دورية سوق الجمعة في مطاردة' },
    });
    expect(done.status).toBe(200);
    expect(done.body.assignedUnitName).toBe('دورية أبو سليم');
    expect(done.body.assignmentLog.at(-1)).toMatchObject({ manual: true, reason: 'دورية سوق الجمعة في مطاردة' });

    const officer = await h.login('officer', '20113', 'Officer@2026'); // unit أبو سليم
    const mine = (await h.call('GET', '/api/v1/officer/incidents', { token: officer })).body as { id: string }[];
    expect(mine.some((i) => i.id === res.body.id)).toBe(true);
    const souq = await h.login('officer', '20100', 'Officer@2026');
    expect((await h.call('GET', `/api/v1/officer/incidents/${res.body.id}`, { token: souq })).status).toBe(404);
  });

  it('marks the unit BUSY while its officer handles an incident, AVAILABLE when none is left open', async () => {
    const officer = await h.login('officer', '20113', 'Officer@2026');
    const unitOf = async () => ((await h.call('GET', '/api/v1/admin/units', { token: admin })).body as { name: string; status: string }[]).find((u) => u.name === 'دورية أبو سليم')!.status;
    const open = (await h.call('GET', '/api/v1/officer/incidents', { token: officer })).body as { id: string; status: string }[];
    for (const i of open.filter((x) => x.status === 'IN_PROGRESS')) {
      await h.call('POST', `/api/v1/officer/incidents/${i.id}/close`, { token: officer, body: { note: 'تمت المعالجة' } });
    }
    const fresh = open.find((x) => x.status === 'NEW')!;
    await h.call('POST', `/api/v1/officer/incidents/${fresh.id}/start`, { token: officer });
    expect(await unitOf()).toBe('BUSY');
    await h.call('POST', `/api/v1/officer/incidents/${fresh.id}/close`, { token: officer, body: { note: 'تمت المعالجة' } });
    expect(await unitOf()).toBe('AVAILABLE');
  });
});

describe('collections: suspension for unpaid violations', () => {
  it('lists overdue citizens, suspends the account (login refused with the reason), and reinstates it', async () => {
    const finance = await h.login('admin', 'finance', 'Finance@2026');
    const overdue = (await h.call('GET', '/api/v1/admin/collections/overdue', { token: finance })).body;
    expect(overdue.graceDays).toBe(30);
    const target = overdue.items.find((i: { accountStatus: string }) => i.accountStatus === 'ACTIVE');
    expect(target.overdueAmount).toBeGreaterThan(0);
    const citizen = await h.db.citizen.findUniqueOrThrow({ where: { id: target.citizenId } });

    expect((await h.call('POST', `/api/v1/admin/collections/${target.citizenId}/suspend`, { token: finance, body: {} })).status).toBe(204);
    const login = await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: citizen.phone, password: 'Test1234' } });
    expect(login.body.code).toBe('ACCOUNT_SUSPENDED');
    expect(login.body.details.reason).toContain('عدم سداد');

    expect((await h.call('POST', `/api/v1/admin/collections/${target.citizenId}/reinstate`, { token: finance })).status).toBe(204);
    expect((await h.call('POST', '/api/v1/citizen/auth/login', { body: { identifier: citizen.phone, password: 'Test1234' } })).status).toBe(200);
  });

  it('is limited to staff with manage_collections', async () => {
    const exams = await h.login('admin', 'exams', 'Exams@2026');
    expect((await h.call('GET', '/api/v1/admin/collections/overdue', { token: exams })).status).toBe(403);
  });
});

describe('citizen data changes', () => {
  it('changes the phone with the current password and a code sent to the new number', async () => {
    // A generated account no other test touches (workflow.test.ts locks 0942222222).
    const someone = await h.db.citizen.findFirstOrThrow({ where: { status: 'ACTIVE', id: { startsWith: 'citizen-' } }, orderBy: { id: 'desc' } });
    const token = await h.login('citizen', someone.phone, 'Test1234');
    const wrong = await h.call('POST', '/api/v1/citizen/me/phone/request', { token, body: { newPhone: '0947777777', password: 'nope' } });
    expect(wrong.body.code).toBe('WRONG_PASSWORD');
    expect((await h.call('POST', '/api/v1/citizen/me/phone/request', { token, body: { newPhone: '0947777777', password: 'Test1234' } })).status).toBe(204);
    const bad = await h.call('POST', '/api/v1/citizen/me/phone/confirm', { token, body: { newPhone: '0947777777', code: '000000' } });
    expect(bad.body.code).toBe('WRONG_CODE');
    const ok = await h.call('POST', '/api/v1/citizen/me/phone/confirm', { token, body: { newPhone: '0947777777', code: '123456' } });
    expect(ok.body.phone).toBe('0947777777');
    await h.login('citizen', '0947777777', 'Test1234');
  });

  it('sends identity corrections to the administration, one at a time, applied on approval', async () => {
    const token = await h.login('citizen', '0912345678', 'Test1234');
    const req = await h.call('POST', '/api/v1/citizen/me/corrections', { token, body: { birthDate: '1998-03-15', reason: 'خطأ في يوم الميلاد عند التسجيل' } });
    expect(req.status).toBe(201);
    expect((await h.call('POST', '/api/v1/citizen/me/corrections', { token, body: { birthDate: '1998-03-16', reason: 'طلب آخر' } })).status).toBe(409);
    expect((await h.call('GET', '/api/v1/citizen/me', { token })).body.birthDate).toBe('1998-03-14'); // unchanged until approved

    const pending = (await h.call('GET', '/api/v1/admin/corrections?status=PENDING', { token: admin })).body;
    expect(pending.find((c: { id: string }) => c.id === req.body.id).requested.birthDate).toBe('1998-03-15');
    await h.call('POST', `/api/v1/admin/corrections/${req.body.id}/approve`, { token: admin });
    expect((await h.call('GET', '/api/v1/citizen/me', { token })).body.birthDate).toBe('1998-03-15');
  });
});

describe('exam postponement', () => {
  it('cancels the appointment, frees the seat and returns the request to the admin queue (max twice, not within 24 h)', async () => {
    const token = await h.login('citizen', '0912345678', 'Test1234');
    const requests = (await h.call('GET', '/api/v1/citizen/requests', { token })).body as { id: string; status: string; canPostponeExam: boolean }[];
    const r = requests.find((x) => x.status === 'EYE_EXAM_SCHEDULED')!;
    expect(r.canPostponeExam).toBe(true);
    const booking = await h.db.examBooking.findFirstOrThrow({ where: { requestId: r.id, cancelledAt: null } });
    const before = await h.db.examSlot.findUniqueOrThrow({ where: { id: booking.slotId } });

    const done = await h.call('POST', `/api/v1/citizen/requests/${r.id}/postpone-exam`, { token });
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'EYE_EXAM_SCHEDULED', awaitingExamType: 'EYE', canPostponeExam: false });
    expect(done.body.eyeExam).toBeUndefined();
    expect((await h.db.examSlot.findUniqueOrThrow({ where: { id: booking.slotId } })).booked).toBe(before.booked - 1);

    const queue = (await h.call('GET', '/api/v1/admin/exams/awaiting-slot', { token: admin })).body;
    expect(queue.find((q: { requestId: string }) => q.requestId === r.id)).toMatchObject({ examType: 'EYE', isPostponed: true });

    // The administration books a new date; postponing a second time is still allowed, a third is not.
    const slots = (await h.call('GET', `/api/v1/admin/exam-slots/available?type=EYE&from=${addDays(todayIso(), 3)}`, { token: admin })).body;
    expect((await h.call('POST', '/api/v1/admin/exams/assign', { token: admin, body: { requestId: r.id, slotId: slots[0].id } })).status).toBe(204);
    expect((await h.call('POST', `/api/v1/citizen/requests/${r.id}/postpone-exam`, { token })).status).toBe(200);
    const slots2 = (await h.call('GET', `/api/v1/admin/exam-slots/available?type=EYE&from=${addDays(todayIso(), 3)}`, { token: admin })).body;
    await h.call('POST', '/api/v1/admin/exams/assign', { token: admin, body: { requestId: r.id, slotId: slots2[0].id } });
    const third = await h.call('POST', `/api/v1/citizen/requests/${r.id}/postpone-exam`, { token });
    expect(third.status).toBe(409);
  });

  it('refuses within 24 hours of the exam', async () => {
    const token = await h.login('citizen', '0912345678', 'Test1234');
    const r = ((await h.call('GET', '/api/v1/citizen/requests', { token })).body as { id: string; status: string; eyeExam?: { dateTime: string } }[]).find(
      (x) => x.status === 'EYE_EXAM_SCHEDULED' && x.eyeExam,
    )!;
    const examDay = Math.ceil((Date.parse(r.eyeExam!.dateTime) - Date.now()) / 86_400_000);
    clock.advanceDays(examDay - 1); // the day before, < 24 h before the exam time
    const res = await h.call('POST', `/api/v1/citizen/requests/${r.id}/postpone-exam`, { token });
    expect(res.status).toBe(409);
  });
});
