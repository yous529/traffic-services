/**
 * Development seed. Reuses the admin platform's deterministic mock generator
 * (admin/src/data/mock/seed.ts) so the API serves the same Libyan data the
 * three apps were built against, then adds the citizen/officer demo accounts
 * of the Flutter mock (mobile/README.md). Dates are relative to today.
 *
 *   npm run db:seed          (empty database only)
 *   SEED_FORCE=1 npm run db:seed   (wipes and re-seeds)
 *
 * For a public deployment set SEED_PASSWORDS=random and SEED_CREDENTIALS_FILE=<path outside the repo>:
 * every staff account gets its own strong random password and citizens share one, written
 * only to that file (never printed, never committed).
 *
 * Every seeded citizen signs in with Test1234; staff passwords are in README.md.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createSeed } from '../../admin/src/data/mock/seed.ts';
import { documentImage, personPhoto } from '../../admin/src/data/mock/images.ts';
import { createDb, nextLicenseNo, nextNumber } from '../src/db.ts';
import type { Prisma } from '../src/generated/prisma/client.ts';
import { addDays, addYears, businessDayStart, clock, configureDates, isoToDate, todayIso } from '../src/lib/dates.ts';
import { hashPassword } from '../src/lib/passwords.ts';
import { joinName, sha256Hex, type PersonName } from '../src/lib/util.ts';
import { loadConfig } from '../src/config.ts';

try {
  process.loadEnvFile();
} catch {
  /* use the real environment */
}
const config = loadConfig();
if (config.NODE_ENV === 'production') throw new Error('Refusing to seed a production database');
configureDates(config.BUSINESS_TZ);

const db = createDb(config.DATABASE_URL, config.DATABASE_CA_CERT);
const RANDOM_PASSWORDS = process.env.SEED_PASSWORDS === 'random';
const CREDENTIALS_FILE = process.env.SEED_CREDENTIALS_FILE;
if (RANDOM_PASSWORDS && !CREDENTIALS_FILE) throw new Error('SEED_PASSWORDS=random needs SEED_CREDENTIALS_FILE (a path outside the repository)');
/** 12 random URL-safe characters plus a letter and a digit (meets the app's password rule). */
const strongPassword = () => `${randomBytes(9).toString('base64url')}a7`;
const CITIZEN_PASSWORD = RANDOM_PASSWORDS ? strongPassword() : 'Test1234';
const issuedPasswords: [string, string][] = [];

/* ------------------------------------------------------------------ helpers */

const uploadCache = new Map<string, string>();

/** Stores a generated `data:image/svg+xml` URI as a file and returns its upload id (deduplicated per owner). */
async function uploadDataUri(uri: string, fileName: string, purpose: 'REQUEST_DOCUMENT' | 'INCIDENT_PHOTO' | 'PROFILE_PHOTO', citizenId: string | null): Promise<string> {
  const key = `${citizenId ?? '-'}|${uri}`;
  const cached = uploadCache.get(key);
  if (cached) return cached;
  const svg = decodeURIComponent(uri.slice(uri.indexOf(',') + 1));
  const data = Buffer.from(svg, 'utf8');
  const row = await db.upload.create({
    data: { citizenId, purpose, fileName, mimeType: 'image/svg+xml', sizeBytes: data.length, sha256: sha256Hex(data), blob: { create: { data: new Uint8Array(data) } } },
  });
  uploadCache.set(key, row.id);
  return row.id;
}

const nameParts = (n: PersonName) => ({ firstName: n.first, fatherName: n.father, grandfatherName: n.grandfather, familyName: n.family, fullName: joinName(n) });
const at = (iso: string, hour: number, minute = 0) => new Date(businessDayStart(iso).getTime() + (hour * 60 + minute) * 60_000);
const ago = (days: number, hour = 10) => at(addDays(todayIso(), -days), hour);

/** Empties every data table and resets the counters (one transaction, foreign-key checks off on its connection). */
async function wipe() {
  await db.$transaction(
    async (tx) => {
      const tables = await tx.$queryRaw<{ name: string }[]>`
        SELECT table_name AS name FROM information_schema.tables
        WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' AND table_name NOT IN ('_prisma_migrations', 'NumberSequence')`;
      await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
      for (const t of tables) await tx.$executeRawUnsafe(`DELETE FROM \`${t.name.replace(/`/g, '')}\``);
      await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
      await tx.numberSequence.updateMany({ where: { name: { not: 'license' } }, data: { value: 0 } });
      await tx.numberSequence.update({ where: { name: 'license' }, data: { value: 400000 } });
    },
    { timeout: 120_000 },
  );
}

/* --------------------------------------------------------------------- main */

async function main() {
  const existing = await db.citizen.count();
  if (existing > 0 && process.env.SEED_FORCE !== '1') {
    console.log(`Database already has ${existing} citizens; set SEED_FORCE=1 to wipe and re-seed.`);
    return;
  }
  await wipe();
  const started = Date.now();
  const mock = createSeed();
  const citizenHash = await hashPassword(CITIZEN_PASSWORD);

  /* ---------- reference data ---------- */
  await db.settings.create({
    data: {
      id: 1,
      licenseValidityYears: mock.settings.licenseValidityYears,
      minAgeA: mock.settings.minAgeA,
      minAgeB: mock.settings.minAgeB,
      retestWaitDays: mock.settings.retestWaitDays,
      criminalCertValidityDays: mock.settings.criminalCertValidityDays,
      birthCertValidityDays: mock.settings.birthCertValidityDays,
      emergencyNumber: mock.settings.emergencyNumber,
      contactNumber: mock.settings.contactNumber,
    },
  });
  await db.smsTemplate.createMany({ data: mock.settings.smsTemplates });
  await db.center.createMany({ data: mock.centers.map((name) => ({ name })) });
  await db.unit.createMany({ data: mock.units.map((u) => ({ id: u.id, name: u.name, city: u.city, lat: u.lat, lng: u.lng })) });
  await db.rolePermission.createMany({
    data: Object.entries(mock.matrix).flatMap(([role, permissions]) => permissions.map((permission) => ({ role: role as never, permission }))),
  });
  await db.lawArticle.createMany({
    data: mock.laws.map((l) => ({ id: l.id, number: l.number, topic: l.topic, title: l.title, text: l.text, fine: l.fine, active: l.active })),
  });

  /* ---------- staff (officers 20100 / 20113 carry the names used by the police app demo) ---------- */
  const officerNames: Record<string, string> = {
    '20100': 'الملازم أول عادل منصور الطاهر الزوي',
    '20113': 'المساعد جمعة ميلاد فرج الدرسي',
  };
  const hashes = new Map<string, string>();
  if (RANDOM_PASSWORDS) {
    for (const s of mock.staff) {
      s.password = strongPassword();
      issuedPasswords.push([`${s.username} (${s.employeeNo}, ${s.role}${s.status === 'SUSPENDED' ? ', suspended' : ''})`, s.password]);
    }
  }
  for (const s of mock.staff) if (!hashes.has(s.password)) hashes.set(s.password, await hashPassword(s.password));
  for (const s of mock.staff) s.fullName = officerNames[s.employeeNo] ?? s.fullName;
  await db.staff.createMany({
    data: mock.staff.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      username: s.username,
      employeeNo: s.employeeNo,
      kind: s.kind,
      role: s.role,
      unitId: s.unitId ?? null,
      phone: s.phone,
      status: s.status,
      passwordHash: hashes.get(s.password) ?? '',
    })),
  });
  const staffByName = new Map(mock.staff.map((s) => [s.fullName, s.id]));
  const adminId = mock.staff.find((s) => s.username === 'admin')?.id ?? null;

  /* ---------- citizens ---------- */
  for (const a of mock.accounts) {
    await db.citizen.create({
      data: {
        id: a.id,
        requestNo: a.requestNo,
        ...nameParts(a.name),
        nationalId: a.nationalId,
        phone: a.phone,
        birthDate: isoToDate(a.birthDate),
        city: a.city,
        passwordHash: citizenHash,
        status: a.status,
        rejectionReason: a.rejectionReason ?? null,
        createdAt: new Date(a.createdAt),
      },
    });
    const photo = await uploadDataUri(a.photoUrl, 'photo.svg', 'PROFILE_PHOTO', a.id);
    await db.citizen.update({ where: { id: a.id }, data: { photoUploadId: photo } });
  }
  const liveCitizenByNid = new Map(mock.accounts.filter((a) => a.status === 'ACTIVE').map((a) => [a.nationalId, a.id]));
  const citizenByPhone = new Map(mock.accounts.filter((a) => a.status === 'ACTIVE').map((a) => [a.phone, a.id]));

  /* ---------- slots ---------- */
  await db.examSlot.createMany({
    data: mock.slots.map((s) => ({ id: s.id, type: s.type, date: isoToDate(s.date), time: s.time, center: s.center, capacity: s.capacity, booked: s.booked })),
  });

  /* ---------- licence documents (before requests: renewals point at them) ---------- */
  const requestIdByNo = new Map(mock.requests.map((r) => [r.requestNo, r.id]));
  // Insert documents without requestId first; link after the requests exist.
  await db.licenseDocument.createMany({
    data: mock.documents.map((d) => ({
      id: d.id,
      licenseNo: d.licenseNo,
      citizenId: d.citizen.id,
      category: d.category,
      issueDate: isoToDate(d.issueDate),
      expiryDate: isoToDate(d.expiryDate),
      status: d.status,
      source: d.source,
      suspensionReason: d.suspensionReason ?? null,
    })),
  });
  const docIdByNo = new Map(mock.documents.map((d) => [d.licenseNo, d.id]));

  /* ---------- requests ---------- */
  let order = 0;
  for (const r of mock.requests) {
    await db.licenseRequest.create({
      data: {
        id: r.id,
        requestNo: r.requestNo,
        citizenId: r.citizen.id,
        type: r.type,
        category: r.category,
        status: r.status,
        passportFirst: r.passportName.first,
        passportFather: r.passportName.father,
        passportGrandfather: r.passportName.grandfather,
        passportFamily: r.passportName.family,
        contactPhone: r.contactPhone,
        paperLicenseNumber: r.paperLicenseNumber ?? null,
        renewedLicenseId: r.renewedLicenseNo ? (docIdByNo.get(r.renewedLicenseNo) ?? null) : null,
        rejectionReason: r.rejectionReason ?? null,
        scheduledIssueDate: r.scheduledIssueDate ? isoToDate(r.scheduledIssueDate) : null,
        pendingExamType: r.pendingExamType ?? null,
        retryAvailableFrom: r.retryAvailableFrom ? isoToDate(r.retryAvailableFrom) : null,
        createdAt: new Date(r.createdAt),
        history: {
          create: r.history.map((h) => ({
            status: h.status,
            at: new Date(h.at),
            actorName: h.by,
            actorType: h.by === '' ? 'SYSTEM' : h.by === joinName(r.citizen.name) ? 'CITIZEN' : 'STAFF',
            note: h.note ?? null,
          })),
        },
        ...(r.criminalReview
          ? {
              criminalReview: {
                create: {
                  result: r.criminalReview.result,
                  note: r.criminalReview.note ?? null,
                  reviewedById: staffByName.get(r.criminalReview.reviewedBy) ?? adminId ?? '',
                  reviewedAt: new Date(r.criminalReview.reviewedAt),
                },
              },
            }
          : {}),
      },
    });
    for (const doc of r.documents) {
      const uploadId = await uploadDataUri(doc.url, `${doc.type.toLowerCase()}.svg`, 'REQUEST_DOCUMENT', r.citizen.id);
      await db.requestDocument.create({
        data: {
          requestId: r.id,
          fileType: doc.type,
          uploadId,
          issueDate: doc.issueDate ? isoToDate(doc.issueDate) : null,
          certificateNumber: doc.certificateNumber ?? null,
        },
      });
    }
  }
  for (const d of mock.documents) {
    const requestId = requestIdByNo.get(d.requestNo);
    if (requestId) await db.licenseDocument.update({ where: { id: d.id }, data: { requestId } });
  }

  /* ---------- bookings (the mock's archived attempts have no request and are skipped) ---------- */
  const base = clock.now().getTime() - 400 * 86_400_000;
  await db.examBooking.createMany({
    data: mock.bookings
      .filter((b) => b.requestId !== 'archived')
      .map((b) => ({
        id: b.id,
        requestId: b.requestId,
        slotId: b.slotId,
        type: b.type,
        result: b.result ?? null,
        resultAt: b.resultAt ? new Date(b.resultAt) : null,
        createdAt: new Date(base + (order += 1) * 1000),
      })),
  });

  /* ---------- violations & payments ---------- */
  const lawIdByNumber = new Map(mock.laws.map((l) => [l.number, l.id]));
  await db.violation.createMany({
    data: mock.violations.map((v) => ({
      id: v.id,
      violationNo: v.violationNo,
      citizenId: liveCitizenByNid.get(v.nationalId) ?? null,
      nationalId: v.nationalId,
      holderName: v.citizenName as unknown as Prisma.InputJsonValue,
      licenseNo: v.licenseNo ?? null,
      plateNo: v.plateNo ?? null,
      articleId: lawIdByNumber.get(v.articleNumber) ?? '',
      amount: v.amount,
      status: v.status,
      at: new Date(v.at),
      locationLabel: v.location,
      officerId: staffByName.get(v.officerName) ?? null,
    })),
  });
  const violationByNo = new Map(mock.violations.map((v) => [v.violationNo, v]));
  await db.payment.createMany({
    data: mock.payments.map((p) => {
      const v = violationByNo.get(p.violationNo);
      return {
        id: p.id,
        receiptNo: p.receiptNo,
        violationId: v?.id ?? '',
        citizenId: v ? (liveCitizenByNid.get(v.nationalId) ?? null) : null,
        amount: p.amount,
        paidAt: new Date(p.paidAt),
        idempotencyKey: `seed-${p.id}`,
      };
    }),
  });

  /* ---------- incidents ---------- */
  const unitByName = new Map(mock.units.map((u) => [u.name, u.id]));
  let photoSeed = 0;
  for (const i of mock.incidents) {
    const created = new Date(i.createdAt);
    const photoIds: string[] = [];
    for (const img of i.images) photoIds.push(await uploadDataUri(img, `incident-${(photoSeed += 1)}.svg`, 'INCIDENT_PHOTO', null));
    await db.incident.create({
      data: {
        id: i.id,
        incidentNo: i.incidentNo,
        reporterId: citizenByPhone.get(i.reporterPhone) ?? null,
        description: i.description,
        hasInjuries: i.hasInjuries,
        lat: i.lat,
        lng: i.lng,
        locationLabel: i.locationLabel,
        status: i.status,
        assignedUnitId: i.assignedUnitId ?? null,
        closeNote: i.status === 'CLOSED' ? 'تمت معالجة البلاغ وفتح الطريق.' : null,
        closedAt: i.status === 'CLOSED' ? new Date(created.getTime() + 90 * 60_000) : null,
        createdAt: created,
        photos: { create: photoIds.map((uploadId) => ({ uploadId })) },
        assignments: {
          create: i.assignmentLog.map((a) => ({
            unitId: unitByName.get(a.unitName) ?? '',
            manual: a.manual,
            reason: a.manual ? 'إعادة إسناد من المشغّل' : 'إسناد آلي: أقرب دورية متاحة',
            at: new Date(a.at),
            byStaffId: staffByName.get(a.by) ?? null,
          })),
        },
      },
    });
  }

  /* ---------- staff notifications (each employee gets the mock's inbox) ---------- */
  const employees = mock.staff.filter((s) => s.kind === 'EMPLOYEE');
  await db.notification.createMany({
    data: employees.flatMap((s) =>
      mock.notifications.map((n) => ({
        recipientType: 'STAFF' as const,
        staffId: s.id,
        title: n.title,
        body: n.body,
        route: n.link,
        readAt: n.read ? new Date(n.at) : null,
        createdAt: new Date(n.at),
      })),
    ),
  });

  /* ---------- move the counters past the seeded numbers ---------- */
  const c = mock.counters;
  for (const [name, value] of Object.entries({ account: c.account, request: c.request, violation: c.violation, receipt: c.receipt, incident: c.incident, license: c.license })) {
    await db.numberSequence.update({ where: { name }, data: { value: BigInt(Number(value ?? (name === 'license' ? 400000 : 0))) } });
  }

  await seedMobileDemo(citizenHash);

  if (RANDOM_PASSWORDS && CREDENTIALS_FILE) {
    const lines = [
      'Traffic services demo — sign-in passwords (keep private)',
      `Generated: ${new Date().toISOString()}`,
      '',
      `All citizen accounts (e.g. phone 0912345678): ${CITIZEN_PASSWORD}`,
      '',
      'Staff (admin platform: username; officer app: employee number):',
      ...issuedPasswords.map(([who, pw]) => `  ${who}: ${pw}`),
      '',
    ];
    writeFileSync(CREDENTIALS_FILE, lines.join('\n'), { encoding: 'utf8', flag: 'w', mode: 0o600 });
    console.log(`Passwords written to ${CREDENTIALS_FILE}`);
  }

  const counts = await Promise.all([db.citizen.count(), db.licenseRequest.count(), db.licenseDocument.count(), db.violation.count(), db.incident.count(), db.upload.count()]);
  console.log(
    `Seeded in ${((Date.now() - started) / 1000).toFixed(1)} s: ${counts[0]} citizens, ${counts[1]} requests, ${counts[2]} licences, ${counts[3]} violations, ${counts[4]} incidents, ${counts[5]} files.`,
  );
}

/* --------------------------------------------------------------------------
 * Demo accounts of the Flutter mock (mobile/README.md), so the citizen and
 * police apps can be exercised against the API with the documented logins.
 * ------------------------------------------------------------------------ */
async function seedMobileDemo(passwordHash: string) {
  const today = todayIso();
  const center = (await db.center.findFirstOrThrow({ orderBy: { name: 'asc' } })).name;

  const accounts: { id: string; name: PersonName; nid: string; phone: string; birth: string; city: string; status: 'ACTIVE' | 'PENDING' | 'REJECTED' | 'SUSPENDED'; reason?: string }[] = [
    { id: 'acc-1', name: { first: 'محمد', father: 'علي', grandfather: 'سالم', family: 'الورفلي' }, nid: '119980314527', phone: '0912345678', birth: '1998-03-14', city: 'سوق الجمعة', status: 'ACTIVE' },
    { id: 'acc-2', name: { first: 'أحمد', father: 'محمد', grandfather: 'علي', family: 'الترهوني' }, nid: '119950722110', phone: '0921111111', birth: '1995-07-22', city: 'أبو سليم', status: 'ACTIVE' },
    { id: 'acc-3', name: { first: 'أحمد', father: 'محمد', grandfather: 'علي', family: 'الترهوني' }, nid: '120010205874', phone: '0942222222', birth: '2001-02-05', city: 'حي الأندلس', status: 'ACTIVE' },
    { id: 'acc-4', name: { first: 'سالم', father: 'فرج', grandfather: 'مفتاح', family: 'الككلي' }, nid: '119990901236', phone: '0913333333', birth: '1999-09-01', city: 'عين زارة', status: 'PENDING' },
    {
      id: 'acc-5',
      name: { first: 'هدى', father: 'عبدالله', grandfather: 'ميلاد', family: 'البرعصي' },
      nid: '220000417365',
      phone: '0924444444',
      birth: '2000-04-17',
      city: 'قصر بن غشير',
      status: 'REJECTED',
      reason: 'البيانات المدخلة لا تطابق السجل المدني',
    },
    { id: 'acc-6', name: { first: 'خالد', father: 'عمر', grandfather: 'نوري', family: 'المنقوش' }, nid: '119870611452', phone: '0915555555', birth: '1987-06-11', city: 'خلة الفرجان', status: 'SUSPENDED' },
  ];
  const clash = await db.citizen.findFirst({ where: { OR: accounts.flatMap((a) => [{ nationalId: a.nid }, { phone: a.phone }]) } });
  if (clash) throw new Error(`demo account clashes with generated data (${clash.phone}); change the generator seed`);
  for (const a of accounts) {
    await db.citizen.create({
      data: {
        id: a.id,
        requestNo: await nextNumber(db, 'account'),
        ...nameParts(a.name),
        nationalId: a.nid,
        phone: a.phone,
        birthDate: isoToDate(a.birth),
        city: a.city,
        passwordHash,
        status: a.status,
        rejectionReason: a.reason ?? null,
        createdAt: ago(400),
      },
    });
  }

  // An identity-correction request waiting for the accounts officer.
  await db.profileCorrection.create({
    data: { citizenId: 'acc-2', birthDate: isoToDate('1995-07-23'), reason: 'تاريخ الميلاد في السجل المدني 23/07/1995 وليس 22/07/1995' },
  });

  const licence = async (citizenId: string, category: 'A' | 'B', issue: string, status: 'ACTIVE' | 'REPLACED' | 'SUSPENDED' | 'EXPIRED', requestId: string | null = null) =>
    (
      await db.licenseDocument.create({
        data: {
          licenseNo: await nextLicenseNo(db, category),
          citizenId,
          category,
          issueDate: isoToDate(issue),
          expiryDate: isoToDate(addYears(issue, 10)),
          status,
          source: 'NEW',
          requestId,
          suspensionReason: status === 'SUSPENDED' ? 'قرار من النيابة العامة بسحب الرخصة مؤقتاً' : null,
        },
      })
    ).id;

  const slot = async (type: 'EYE' | 'DRIVING', date: string, time: string) =>
    (await db.examSlot.create({ data: { type, date: isoToDate(date), time, center, capacity: 20, booked: 1 } })).id;

  // Request documents for the demo citizen.
  const demoName = accounts[0]!.name;
  const docs = async (createdIso: string) => {
    const holder = `${demoName.first} ${demoName.family}`;
    const up = (title: string, file: string) => uploadDataUri(documentImage(title, holder), file, 'REQUEST_DOCUMENT', 'acc-1');
    return [
      { fileType: 'ID_OR_PASSPORT' as const, uploadId: await up('جواز سفر', 'passport.svg') },
      { fileType: 'BIRTH_CERT' as const, uploadId: await up('شهادة ميلاد', 'birth.svg'), issueDate: isoToDate(addDays(createdIso, -40)) },
      { fileType: 'RESIDENCE_CERT' as const, uploadId: await up('شهادة إقامة', 'residence.svg') },
      { fileType: 'PERSONAL_PHOTO' as const, uploadId: await uploadDataUri(personPhoto(7, false), 'photo.svg', 'REQUEST_DOCUMENT', 'acc-1') },
      {
        fileType: 'CRIMINAL_RECORD_CERT' as const,
        uploadId: await up('الحالة الجنائية', 'criminal.svg'),
        issueDate: isoToDate(addDays(createdIso, -20)),
        certificateNumber: `734512/${today.slice(0, 4)}`,
      },
    ];
  };
  const passport = { passportFirst: demoName.first, passportFather: demoName.father, passportGrandfather: demoName.grandfather, passportFamily: demoName.family, contactPhone: '0912345678' };
  const reviewer = (await db.staff.findFirstOrThrow({ where: { username: 'licenses' } })).id;

  // req-1: NEW A, issued ten years ago (the licence expires in ~20 days → renewal is relevant).
  const oldIssue = addDays(addYears(today, -10), 20);
  const c1 = addDays(oldIssue, -45);
  const req1 = await db.licenseRequest.create({
    data: {
      requestNo: await nextNumber(db, 'request'),
      citizenId: 'acc-1',
      type: 'NEW',
      category: 'A',
      status: 'ISSUED',
      ...passport,
      createdAt: at(c1, 10),
      scheduledIssueDate: isoToDate(oldIssue),
      history: {
        create: [
          { status: 'UNDER_REVIEW', at: at(c1, 10), actorType: 'CITIZEN', actorName: joinName(demoName) },
          { status: 'REJECTED', at: at(addDays(c1, 2), 10), actorType: 'STAFF', actorName: 'هدى محمد علي الفيتوري', note: 'صورة الجواز غير واضحة' },
          { status: 'UNDER_REVIEW', at: at(addDays(c1, 4), 10), actorType: 'CITIZEN', actorName: joinName(demoName) },
          { status: 'EYE_EXAM_SCHEDULED', at: at(addDays(c1, 6), 10), actorType: 'STAFF', actorName: 'هدى محمد علي الفيتوري' },
          { status: 'DRIVING_EXAM_SCHEDULED', at: at(addDays(c1, 13), 10), actorType: 'SYSTEM', actorName: '' },
          { status: 'AWAITING_ISSUANCE', at: at(addDays(c1, 38), 10), actorType: 'STAFF', actorName: 'خالد عمر سالم المنقوش' },
          { status: 'ISSUED', at: at(oldIssue, 8), actorType: 'SYSTEM', actorName: '' },
        ],
      },
      criminalReview: { create: { result: 'CLEAR', reviewedById: reviewer, reviewedAt: at(addDays(c1, 5), 9) } },
    },
  });
  await db.requestDocument.createMany({ data: (await docs(c1)).map((d) => ({ ...d, requestId: req1.id })) });
  const attempts: [string, 'EYE' | 'DRIVING', string, string, 'PASS' | 'FAIL'][] = [
    [addDays(c1, 12), 'EYE', '09:00', 'eye', 'PASS'],
    [addDays(c1, 20), 'DRIVING', '10:00', 'drive1', 'FAIL'],
    [addDays(c1, 31), 'DRIVING', '10:00', 'drive2', 'PASS'],
  ];
  let n = 0;
  for (const [date, type, time, , result] of attempts) {
    await db.examBooking.create({
      data: { requestId: req1.id, slotId: await slot(type, date, time), type, result, resultAt: at(date, 13), createdAt: new Date(at(c1, 11).getTime() + (n += 1) * 1000) },
    });
  }
  const demoA = await licence('acc-1', 'A', oldIssue, 'ACTIVE', req1.id);

  // req-2: NEW B, eye exam booked in three days.
  const c2 = addDays(today, -9);
  const req2 = await db.licenseRequest.create({
    data: {
      requestNo: await nextNumber(db, 'request'),
      citizenId: 'acc-1',
      type: 'NEW',
      category: 'B',
      status: 'EYE_EXAM_SCHEDULED',
      ...passport,
      createdAt: at(c2, 10),
      history: {
        create: [
          { status: 'UNDER_REVIEW', at: at(c2, 10), actorType: 'CITIZEN', actorName: joinName(demoName) },
          { status: 'EYE_EXAM_SCHEDULED', at: at(addDays(c2, 2), 10), actorType: 'STAFF', actorName: 'هدى محمد علي الفيتوري' },
        ],
      },
      criminalReview: { create: { result: 'CLEAR', reviewedById: reviewer, reviewedAt: at(addDays(c2, 1), 9) } },
    },
  });
  await db.requestDocument.createMany({ data: (await docs(c2)).map((d) => ({ ...d, requestId: req2.id })) });
  await db.examBooking.create({ data: { requestId: req2.id, slotId: await slot('EYE', addDays(today, 3), '09:00'), type: 'EYE' } });

  // req-3: RENEWAL A, rejected (expired criminal-record certificate) → can be corrected and resubmitted.
  const c3 = addDays(today, -24);
  const req3 = await db.licenseRequest.create({
    data: {
      requestNo: await nextNumber(db, 'request'),
      citizenId: 'acc-1',
      type: 'RENEWAL',
      category: 'A',
      status: 'REJECTED',
      ...passport,
      renewedLicenseId: demoA,
      rejectionReason: 'شهادة الحالة الجنائية منتهية الصلاحية',
      createdAt: at(c3, 10),
      history: {
        create: [
          { status: 'UNDER_REVIEW', at: at(c3, 10), actorType: 'CITIZEN', actorName: joinName(demoName) },
          { status: 'REJECTED', at: at(addDays(c3, 1), 10), actorType: 'STAFF', actorName: 'هدى محمد علي الفيتوري', note: 'شهادة الحالة الجنائية منتهية الصلاحية' },
        ],
      },
    },
  });
  await db.requestDocument.createMany({ data: (await docs(addDays(c3, -200))).map((d) => ({ ...d, requestId: req3.id })) });

  // Licences in every status for the police lookup screen.
  const y = Number(today.slice(0, 4));
  await licence('acc-2', 'A', `${y - 12}-03-04`, 'REPLACED');
  await licence('acc-2', 'A', `${y - 2}-03-04`, 'ACTIVE');
  await licence('acc-3', 'A', `${y - 3}-09-20`, 'SUSPENDED');
  await licence('acc-6', 'B', `${y - 11}-05-02`, 'EXPIRED');

  // Violations: two unpaid, two paid.
  const officer = (await db.staff.findFirstOrThrow({ where: { employeeNo: '20100' } })).id;
  const law = async (number: number) => db.lawArticle.findFirstOrThrow({ where: { number } });
  const violations: [number, Date, string, Date | null][] = [
    [13, ago(5, 18), 'أبو سليم — طريق المطار', null],
    [41, ago(12, 8), 'سوق الجمعة — شارع عمر بن الخطاب', null],
    [51, ago(40, 13), 'سوق الجمعة — طريق المعهد', ago(38, 11)],
    [42, ago(75, 17), 'حي الأندلس — الطريق الساحلي', ago(70, 9)],
  ];
  const violationIds: string[] = [];
  for (const [number, when, label, paidAt] of violations) {
    const article = await law(number);
    const v = await db.violation.create({
      data: {
        violationNo: await nextNumber(db, 'violation'),
        citizenId: 'acc-1',
        nationalId: accounts[0]!.nid,
        holderName: demoName as unknown as Prisma.InputJsonValue,
        licenseNo: null,
        plateNo: '5-123456',
        articleId: article.id,
        amount: article.fine,
        status: paidAt ? 'PAID' : 'UNPAID',
        at: when,
        locationLabel: label,
        officerId: officer,
      },
    });
    violationIds.push(v.id);
    if (paidAt) {
      await db.payment.create({
        data: { receiptNo: await nextNumber(db, 'receipt'), violationId: v.id, citizenId: 'acc-1', amount: article.fine, paidAt, idempotencyKey: `seed-${v.id}` },
      });
    }
  }

  const speed = await law(13);
  await db.notification.createMany({
    data: [
      { title: 'موعد امتحان النظر', body: `تم تحديد موعد امتحان النظر للطلب ${req2.requestNo}.`, createdAt: ago(7, 11), route: `/requests/${req2.id}` },
      { title: 'مخالفة جديدة', body: `سُجّلت عليك مخالفة: ${speed.title}.`, createdAt: ago(5, 19), route: `/violations/${violationIds[0]}` },
      { title: 'رفض طلب التجديد', body: 'تم رفض طلب التجديد. افتح الطلب لمعرفة السبب وتصحيحه.', createdAt: ago(23, 12), route: `/requests/${req3.id}`, readAt: ago(22, 9) },
      { title: 'رخصتك تقترب من الانتهاء', body: 'تنتهي رخصتك من الفئة A قريباً. يمكنك تقديم طلب تجديد.', createdAt: ago(2, 9), route: '/records' },
    ].map((x) => ({ recipientType: 'CITIZEN' as const, citizenId: 'acc-1', ...x })),
  });

  // Incidents around unit «دورية سوق الجمعة» for the police app.
  const unit1 = (await db.staff.findUniqueOrThrow({ where: { id: officer } })).unitId;
  const minutesAgo = (m: number) => new Date(clock.now().getTime() - m * 60_000);
  const incidents: [string, boolean, number, number, string, 'NEW' | 'IN_PROGRESS' | 'CLOSED', number, string | null][] = [
    ['تصادم بين سيارتين عند الإشارة الضوئية، وتوقف جزئي لحركة السير.', true, 32.879, 13.196, 'أبو سليم — طريق المطار قرب جسر الفرناج', 'NEW', 6, null],
    ['انقلاب سيارة نقل خفيف على جانب الطريق، والسائق خارج المركبة.', false, 32.865, 13.235, 'عين زارة — الطريق الدائري الثالث', 'NEW', 18, null],
    ['حادث دهس لأحد المشاة عند معبر غير منظم.', true, 32.883, 13.17, 'سوق الجمعة — شارع عمر بن الخطاب', 'IN_PROGRESS', 75, null],
    ['سيارة متوقفة وسط الطريق بعد حادث بسيط، ولا توجد أضرار جسدية.', false, 32.8872, 13.1913, 'سوق الجمعة — طريق المعهد', 'CLOSED', 400, 'تم سحب المركبة وفتح الطريق.'],
  ];
  for (const [description, hasInjuries, lat, lng, label, status, minutes, note] of incidents) {
    const assigned = unit1;
    await db.incident.create({
      data: {
        incidentNo: await nextNumber(db, 'incident'),
        reporterId: 'acc-2',
        description,
        hasInjuries,
        lat,
        lng,
        locationLabel: label,
        status,
        assignedUnitId: assigned,
        closeNote: note,
        closedAt: status === 'CLOSED' ? minutesAgo(minutes - 60) : null,
        createdAt: minutesAgo(minutes),
        ...(assigned ? { assignments: { create: { unitId: assigned, manual: false, reason: 'إسناد آلي: أقرب دورية متاحة', at: minutesAgo(minutes) } } } : {}),
      },
    });
  }
}

/** Units with an incident in progress are BUSY (what the officer app does live). */
async function syncUnitStatuses() {
  const busy = await db.incident.findMany({ where: { status: 'IN_PROGRESS', assignedUnitId: { not: null } }, select: { assignedUnitId: true }, distinct: ['assignedUnitId'] });
  await db.unit.updateMany({ where: { id: { in: busy.map((b) => b.assignedUnitId as string) } }, data: { status: 'BUSY' } });
}

main()
  .then(() => syncUnitStatuses())
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
