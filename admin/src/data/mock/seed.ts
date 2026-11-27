/**
 * Deterministic, realistic Libyan seed data, generated relative to "today"
 * so the calendar, countdowns and validity badges always look current.
 */
import { CITIES, PERMISSIONS, type City, type FileType, type LicenseCategory, type RequestStatus, type RequestType } from '../../domain/enums';
import type {
  AccountRequest,
  CitizenProfile,
  ExamSlot,
  Incident,
  IsoDate,
  LawArticle,
  LicenseRequest,
  PersonName,
  RequestDocument,
  Unit,
} from '../../domain/models';
import { addDays, addYears, fullName, parseIso, toIsoDate, todayIso } from '../../lib/format';
import { clock } from '../../lib/clock';
import { distanceKm } from '../../lib/geo';
import {
  bookSlot,
  issueDocument,
  makeLicenseNo,
  nextId,
  nextNumber,
  pushHistory,
  type MockDb,
  type MockStaff,
} from './db';
import { documentImage, incidentPhoto, paperLicenseImage, personPhoto } from './images';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MALE = ['محمد', 'أحمد', 'علي', 'عبدالله', 'عمر', 'خالد', 'مصطفى', 'يوسف', 'إبراهيم', 'سالم', 'عبدالرحمن', 'حسين', 'ميلاد', 'فرج', 'صالح', 'مفتاح', 'عبدالسلام', 'الطاهر', 'نوري', 'رمضان', 'عادل', 'جمعة', 'المهدي', 'عبدالحميد', 'منصور'];
const FEMALE = ['فاطمة', 'عائشة', 'مريم', 'خديجة', 'سارة', 'نورا', 'أسماء', 'هدى', 'سعاد', 'آمنة', 'زينب', 'حنان', 'رحاب', 'إيناس'];
const FAMILIES = ['الورفلي', 'المصراتي', 'الترهوني', 'الزنتاني', 'البرعصي', 'العبيدي', 'المقريف', 'الشريف', 'الفيتوري', 'بن غلبون', 'الغرياني', 'السويحلي', 'الكبتي', 'المنقوش', 'الطرابلسي', 'الزوي', 'المحجوب', 'بالخير', 'الحاسي', 'الدرسي', 'الككلي', 'الفرجاني', 'القماطي', 'الشتيوي'];
const STREETS: Record<City, string[]> = {
  'سوق الجمعة': ['طريق الشط', 'شارع عمر بن الخطاب', 'طريق المعهد'],
  'أبو سليم': ['طريق المطار', 'شارع الهضبة', 'الطريق الدائري الثاني'],
  'حي الأندلس': ['شارع قرجي', 'طريق قرقارش', 'الطريق الساحلي'],
  'عين زارة': ['طريق عين زارة', 'الطريق الدائري الثالث', 'طريق الشوك'],
  'قصر بن غشير': ['طريق المطار', 'طريق السواني', 'الطريق الرئيسي'],
  'خلة الفرجان': ['طريق خلة الفرجان', 'شارع المشروع', 'الطريق الدائري الثالث'],
};
/** Approximate centre of each Tripoli area. */
const CITY_COORDS: Record<City, [number, number]> = {
  'سوق الجمعة': [32.8948, 13.2361],
  'أبو سليم': [32.8429, 13.1872],
  'حي الأندلس': [32.8737, 13.1136],
  'عين زارة': [32.8059, 13.2420],
  'قصر بن غشير': [32.7012, 13.1772],
  'خلة الفرجان': [32.8250, 13.1460],
};
const CENTERS = ['مركز طرابلس للفحص والامتحانات', 'مركز سوق الجمعة للترخيص', 'مركز أبو سليم للترخيص'];

const LAWS: [number, string, string, number][] = [
  [12, 'speed', 'تجاوز السرعة المقررة بما لا يزيد على 20 كم/س', 50],
  [13, 'speed', 'تجاوز السرعة المقررة بأكثر من 20 كم/س', 150],
  [14, 'speed', 'تجاوز السرعة المقررة بأكثر من 40 كم/س', 300],
  [21, 'signals', 'تجاوز الإشارة الضوئية الحمراء', 250],
  [22, 'signals', 'عدم إعطاء الأولوية للمشاة عند المعابر', 100],
  [23, 'signals', 'عدم الالتزام بإشارة شرطي المرور', 150],
  [24, 'signals', 'السير في عكس الاتجاه', 300],
  [31, 'documents', 'القيادة دون رخصة قيادة', 500],
  [32, 'documents', 'القيادة برخصة منتهية الصلاحية', 100],
  [33, 'documents', 'قيادة مركبة من غير الفئة المرخص بها', 300],
  [34, 'documents', 'عدم حمل وثيقة ملكية المركبة', 50],
  [41, 'safety', 'عدم ربط حزام الأمان', 50],
  [42, 'safety', 'استخدام الهاتف المحمول أثناء القيادة', 100],
  [43, 'safety', 'قيادة مركبة غير صالحة فنياً', 200],
  [44, 'safety', 'عدم تخصيص مقعد آمن للأطفال', 75],
  [45, 'safety', 'القيادة تحت تأثير المسكرات', 1000],
  [51, 'parking', 'الوقوف في مكان ممنوع الوقوف فيه', 30],
  [52, 'parking', 'الوقوف في الأماكن المخصصة لذوي الإعاقة', 100],
  [53, 'parking', 'الوقوف المزدوج المعرقل للسير', 50],
  [54, 'parking', 'الوقوف على الأرصفة', 30],
  [61, 'load', 'تجاوز الحمولة المقررة للمركبة', 200],
  [62, 'load', 'عدم تغطية الحمولة القابلة للتطاير', 100],
  [63, 'load', 'نقل ركاب في صندوق مركبة النقل', 150],
];

const INCIDENT_TEXT = [
  'تصادم بين سيارتين عند الإشارة الضوئية، وتوقف جزئي لحركة السير.',
  'انقلاب سيارة نقل خفيف على جانب الطريق، والسائق خارج المركبة.',
  'اصطدام مركبة بحاجز الطريق بعد انزلاقها بسبب الأمطار.',
  'حادث دهس لأحد المشاة عند معبر غير منظم.',
  'تصادم متعدد بين ثلاث مركبات وازدحام شديد في الاتجاهين.',
  'سيارة متوقفة وسط الطريق بعد حادث بسيط، ولا توجد أضرار جسدية.',
  'اصطدام دراجة نارية بسيارة أجرة عند المنعطف.',
];

const SMS_TEMPLATES = [
  { id: 'account_approved', title: 'اعتماد الحساب', body: 'مرحباً {name}، تم اعتماد حسابك في تطبيق الخدمات المرورية الرقمية. رقم الطلب {request_no}.' },
  { id: 'account_rejected', title: 'رفض طلب الحساب', body: 'عزيزي {name}، تعذّر اعتماد طلب حسابك رقم {request_no}. للاستفسار تواصل مع الإدارة.' },
  { id: 'eye_exam', title: 'موعد امتحان النظر', body: '{name}، تم تحديد موعد امتحان النظر بتاريخ {date} للطلب رقم {request_no}.' },
  { id: 'driving_exam', title: 'موعد امتحان القيادة', body: '{name}، تم حجز امتحان القيادة بتاريخ {date} للطلب رقم {request_no}.' },
  { id: 'issued', title: 'إصدار الرخصة', body: '{name}، صدرت رخصتك الرقمية بتاريخ {date}. يمكنك إبرازها من التطبيق.' },
  { id: 'request_rejected', title: 'رفض طلب الرخصة', body: '{name}، تم رفض الطلب رقم {request_no}. افتح التطبيق للاطلاع على السبب وتصحيحه.' },
];

export function createSeed(): MockDb {
  const rnd = mulberry32(20261125);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)] as T;
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('');
  const today = todayIso();
  const at = (date: IsoDate, h: number, m = 0) => {
    const d = parseIso(date);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const isWorkday = (iso: IsoDate) => {
    const day = parseIso(iso).getDay();
    return day !== 5 && day !== 6; // Friday & Saturday weekend
  };

  const db: MockDb = {
    accounts: [],
    requests: [],
    slots: [],
    bookings: [],
    documents: [],
    violations: [],
    payments: [],
    incidents: [],
    units: [],
    laws: [],
    staff: [],
    matrix: {
      SYSTEM_ADMIN: [...PERMISSIONS],
      LICENSE_OFFICER: ['view_dashboard', 'manage_accounts', 'manage_license_requests', 'manage_issuance', 'view_reports'],
      EXAM_OFFICER: ['view_dashboard', 'manage_exams', 'view_reports'],
      OPERATIONS_OFFICER: ['view_dashboard', 'manage_incidents', 'manage_laws'],
      FINANCE_OFFICER: ['view_dashboard', 'view_violations', 'manage_collections', 'view_reports'],
      TRAFFIC_OFFICER: [],
    },
    settings: {
      licenseValidityYears: 10,
      minAgeA: 18,
      minAgeB: 21,
      retestWaitDays: 7,
      criminalCertValidityDays: 180,
      birthCertValidityDays: 365,
      emergencyNumber: '1515',
      contactNumber: '0213334455',
      paymentGraceDays: 30,
      smsTemplates: SMS_TEMPLATES,
    },
    notifications: [],
    corrections: [],
    centers: CENTERS,
    counters: { request: 4300, account: 1200, violation: 8800, receipt: 5100, incident: 640 },
    sessionUserId: null,
  };

  /* ---------- units & staff ---------- */
  // One patrol unit per Tripoli area, named after it.
  db.units = CITIES.map((city, i): Unit => {
    const [lat, lng] = CITY_COORDS[city];
    return {
      id: `unit-${i + 1}`,
      name: `دورية ${city}`,
      city,
      lat: lat + (rnd() - 0.5) * 0.004,
      lng: lng + (rnd() - 0.5) * 0.004,
      status: 'AVAILABLE',
    };
  });

  const staff: Omit<MockStaff, 'id'>[] = [
    { fullName: 'عبدالسلام فرج الطاهر الككلي', username: 'admin', password: 'Admin@2026', employeeNo: '10021', kind: 'EMPLOYEE', role: 'SYSTEM_ADMIN', phone: '0913456721', status: 'ACTIVE' },
    { fullName: 'هدى محمد علي الفيتوري', username: 'licenses', password: 'License@2026', employeeNo: '10045', kind: 'EMPLOYEE', role: 'LICENSE_OFFICER', phone: '0925561340', status: 'ACTIVE' },
    { fullName: 'خالد عمر سالم المنقوش', username: 'exams', password: 'Exams@2026', employeeNo: '10077', kind: 'EMPLOYEE', role: 'EXAM_OFFICER', phone: '0942218876', status: 'ACTIVE' },
    { fullName: 'مصطفى أحمد ميلاد الشتيوي', username: 'ops', password: 'Ops@2026', employeeNo: '10093', kind: 'EMPLOYEE', role: 'OPERATIONS_OFFICER', phone: '0917789012', status: 'ACTIVE' },
    { fullName: 'سعاد إبراهيم صالح الكبتي', username: 'finance', password: 'Finance@2026', employeeNo: '10108', kind: 'EMPLOYEE', role: 'FINANCE_OFFICER', phone: '0921100457', status: 'ACTIVE' },
    { fullName: 'نوري جمعة رمضان الحاسي', username: 'nouri', password: 'Nouri@2026', employeeNo: '10115', kind: 'EMPLOYEE', role: 'LICENSE_OFFICER', phone: '0946623310', status: 'SUSPENDED' },
  ];
  db.units.forEach((unit, i) => {
    staff.push({
      fullName: `${pick(MALE)} ${pick(MALE)} ${pick(MALE)} ${pick(FAMILIES)}`,
      username: `officer${i + 1}`,
      password: 'Officer@2026',
      employeeNo: String(20100 + i * 13),
      kind: 'OFFICER',
      role: 'TRAFFIC_OFFICER',
      unitId: unit.id,
      phone: `${pick(['091', '092', '094'])}${digits(7)}`,
      status: 'ACTIVE',
    });
  });
  db.staff = staff.map((s, i) => ({ ...s, id: `staff-${i + 1}` }));
  const officers = db.staff.filter((s) => s.kind === 'OFFICER');
  const systemActor = '';
  const reviewer = db.staff[0]?.fullName ?? '';

  /* ---------- laws ---------- */
  db.laws = LAWS.map(([number, topic, title, fine]): LawArticle => ({
    id: `law-${number}`,
    number,
    topic,
    title,
    text: `يُعاقب بغرامة مالية كل سائق ثبت عليه ${title}، وتُضاعف الغرامة عند تكرار المخالفة خلال سنة من تاريخ المخالفة الأولى، دون الإخلال بأي عقوبة أشد ينص عليها قانون آخر.`,
    fine,
    active: number !== 34,
  }));

  /* ---------- citizens & account requests ---------- */
  const usedIds = new Set<string>();
  const usedPhones = new Set<string>();
  const makeCitizen = (i: number, minAge: number): CitizenProfile => {
    const female = rnd() < 0.3;
    const name: PersonName = { first: pick(female ? FEMALE : MALE), father: pick(MALE), grandfather: pick(MALE), family: pick(FAMILIES) };
    const birthDate = addDays(addYears(today, -int(minAge, 58)), -int(0, 360));
    let nationalId = '';
    do nationalId = `${female ? 2 : 1}${birthDate.slice(0, 4)}${digits(7)}`;
    while (usedIds.has(nationalId));
    usedIds.add(nationalId);
    let phone = '';
    do phone = `${pick(['091', '092', '094'])}${digits(7)}`;
    while (usedPhones.has(phone));
    usedPhones.add(phone);
    const city: City = pick(CITIES);
    return { id: `citizen-${i + 1}`, name, nationalId, gender: female ? 'FEMALE' : 'MALE', phone, birthDate, city, photoUrl: personPhoto(i, female) };
  };

  const accountPlan: [AccountRequest['status'], number][] = [['ACTIVE', 72], ['PENDING', 14], ['REJECTED', 5], ['SUSPENDED', 3]];
  let ci = 0;
  for (const [status, count] of accountPlan) {
    for (let k = 0; k < count; k += 1) {
      const citizen = makeCitizen(ci, status === 'ACTIVE' && ci < 62 ? 21 : 18);
      const created =
        status === 'PENDING'
          ? new Date(clock.now().getTime() - (k * 9 + int(1, 8)) * 3_600_000).toISOString()
          : at(addDays(today, -int(40, 400)), int(8, 15), int(0, 59));
      db.accounts.push({
        ...citizen,
        requestNo: nextNumber(db, 'account'),
        status,
        createdAt: created,
        ...(status === 'REJECTED' ? { rejectionReason: 'البيانات لا تطابق السجل المدني' } : {}),
      });
      ci += 1;
    }
  }
  // Two pending requests duplicate existing data, to exercise the duplicate warnings.
  const pending = db.accounts.filter((a) => a.status === 'PENDING');
  const active = db.accounts.filter((a) => a.status === 'ACTIVE');
  if (pending[2] && active[3]) pending[2].nationalId = active[3].nationalId;
  if (pending[4] && active[5]) pending[4].phone = active[5].phone;

  /* ---------- exam slots ---------- */
  const slotTemplates: [ExamSlot['type'], string, number, number][] = [
    ['EYE', '09:00', 0, 20],
    ['EYE', '11:00', 1, 15],
    ['DRIVING', '10:00', 0, 12],
    ['DRIVING', '12:30', 2, 10],
  ];
  const addSlot = (type: ExamSlot['type'], date: IsoDate, time: string, center: string, capacity: number, filler: number) => {
    const slot: ExamSlot = { id: nextId(db, 'slot'), type, date, time, center, capacity, booked: Math.min(filler, capacity - 1) };
    db.slots.push(slot);
    return slot;
  };
  for (let offset = -75; offset <= 28; offset += 1) {
    const date = addDays(today, offset);
    if (!isWorkday(date) && offset !== 0) continue;
    for (const [type, time, centerIdx, capacity] of slotTemplates) {
      const filler = offset < 0 ? int(Math.floor(capacity * 0.5), capacity - 2) : int(0, Math.floor(capacity * 0.5));
      addSlot(type, date, time, CENTERS[centerIdx] ?? '', capacity, filler);
    }
  }
  /** Exams are held on working days only (today excepted, so the demo always has a live day). */
  const toWorkday = (date: IsoDate): IsoDate => {
    let d = date;
    while (!isWorkday(d) && d !== today) d = addDays(d, d < today ? -1 : 1);
    return d;
  };
  const slotOn = (type: ExamSlot['type'], wanted: IsoDate): ExamSlot => {
    const date = toWorkday(wanted);
    const existing = db.slots.find((s) => s.type === type && s.date === date && s.booked < s.capacity);
    return existing ?? addSlot(type, date, type === 'EYE' ? '09:00' : '10:00', CENTERS[0] ?? '', 12, 0);
  };
  const setResult = (bookingDate: IsoDate, result: 'PASS' | 'FAIL' | 'ABSENT') => {
    const booking = db.bookings[db.bookings.length - 1];
    if (booking) {
      booking.result = result;
      booking.resultAt = at(bookingDate, 13);
    }
  };

  /* ---------- licence requests ---------- */
  const plan: [RequestType, RequestStatus, number][] = [
    ['NEW', 'UNDER_REVIEW', 11],
    ['RENEWAL', 'UNDER_REVIEW', 6],
    ['CONVERSION', 'UNDER_REVIEW', 5],
    ['NEW', 'REJECTED', 4],
    ['RENEWAL', 'REJECTED', 2],
    ['CONVERSION', 'REJECTED', 2],
    ['NEW', 'EYE_EXAM_SCHEDULED', 10],
    ['NEW', 'EYE_EXAM_FAILED', 4],
    ['NEW', 'DRIVING_EXAM_SCHEDULED', 8],
    ['NEW', 'DRIVING_EXAM_FAILED', 3],
    ['NEW', 'AWAITING_ISSUANCE', 6],
    ['NEW', 'ISSUED', 36],
    ['RENEWAL', 'ISSUED', 18],
    ['CONVERSION', 'ACTIVATED', 16],
  ];
  const activeCitizens: CitizenProfile[] = active.map((a) => ({
    id: a.id, name: a.name, nationalId: a.nationalId, gender: a.gender, phone: a.phone, birthDate: a.birthDate, city: a.city, photoUrl: a.photoUrl,
  }));
  const certNo = () => `${digits(6)}/${parseIso(today).getFullYear()}`;
  const makeDocs = (type: RequestType, createdDate: IsoDate, citizen: CitizenProfile, expiredBirth: boolean, nearCriminal: boolean, paperNo: string): RequestDocument[] => {
    if (type === 'CONVERSION') {
      return [{ type: 'PAPER_LICENSE', url: paperLicenseImage(`${citizen.name.first} ${citizen.name.family}`, paperNo) }];
    }
    const doc = (fileType: FileType, subtitle: string, extra: Partial<RequestDocument> = {}): RequestDocument => ({
      type: fileType,
      url: fileType === 'PERSONAL_PHOTO' ? citizen.photoUrl : documentImage(subtitle, `${citizen.name.first} ${citizen.name.family}`),
      ...extra,
    });
    return [
      doc('ID_OR_PASSPORT', 'جواز سفر'),
      doc('BIRTH_CERT', 'شهادة ميلاد', { issueDate: addDays(createdDate, expiredBirth ? -int(380, 420) : -int(10, 300)) }),
      doc('RESIDENCE_CERT', 'شهادة إقامة'),
      doc('PERSONAL_PHOTO', ''),
      doc('CRIMINAL_RECORD_CERT', 'الحالة الجنائية', {
        issueDate: addDays(createdDate, nearCriminal ? -int(165, 172) : -int(5, 120)),
        certificateNumber: certNo(),
      }),
    ];
  };

  const usage = new Map<string, Set<LicenseCategory>>();
  let cursor = 0;
  const nextCitizen = (): { citizen: CitizenProfile; category: LicenseCategory } => {
    for (let tries = 0; tries < activeCitizens.length * 2; tries += 1) {
      const citizen = activeCitizens[cursor % activeCitizens.length] as CitizenProfile;
      cursor += 1;
      const used = usage.get(citizen.id) ?? new Set<LicenseCategory>();
      const ageOk = parseIso(today).getFullYear() - parseIso(citizen.birthDate).getFullYear() > 21;
      const category: LicenseCategory | null = !used.has('A') ? 'A' : !used.has('B') && ageOk ? 'B' : null;
      if (category) {
        used.add(category);
        usage.set(citizen.id, used);
        return { citizen, category };
      }
    }
    throw new Error('seed: not enough citizens');
  };

  for (const [type, status, count] of plan) {
    for (let k = 0; k < count; k += 1) {
      const { citizen, category } = nextCitizen();
      let createdDate: IsoDate;
      if (status === 'UNDER_REVIEW') createdDate = addDays(today, -Math.floor(k / 3));
      else if (status === 'REJECTED') createdDate = addDays(today, -int(5, 40));
      else if (status === 'ISSUED' || status === 'ACTIVATED') createdDate = addDays(today, -int(22, 75));
      else createdDate = addDays(today, -int(14, 30));
      const createdAt =
        status === 'UNDER_REVIEW'
          ? new Date(clock.now().getTime() - (k * 5 + 1) * 3_600_000).toISOString()
          : at(createdDate, int(8, 15), int(0, 59));
      if (status === 'UNDER_REVIEW') createdDate = toIsoDate(new Date(createdAt));
      const paperNo = `${digits(3)}-${digits(6)}`;
      const request: LicenseRequest = {
        id: nextId(db, 'req'),
        requestNo: nextNumber(db, 'request'),
        type,
        category,
        status: 'UNDER_REVIEW',
        citizen,
        passportName: citizen.name,
        contactPhone: citizen.phone,
        createdAt,
        documents: makeDocs(type, createdDate, citizen, status === 'UNDER_REVIEW' && (k === 3 || k === 7), status === 'UNDER_REVIEW' && k === 5, paperNo),
        history: [{ status: 'UNDER_REVIEW', at: createdAt, by: fullName(citizen.name) }],
        ...(type === 'CONVERSION' ? { paperLicenseNumber: paperNo } : {}),
      };
      db.requests.push(request);

      // Renewals point to an existing (old) licence.
      if (type === 'RENEWAL') {
        const oldIssue = addDays(addYears(today, -10), int(-40, 60));
        const old = issueDocument(db, { ...request, requestNo: nextNumber(db, 'request') }, oldIssue, 'NEW');
        delete request.issuedDocumentId;
        request.renewedLicenseNo = old.licenseNo;
      }

      const reviewDate = addDays(createdDate, 2);
      const clear = () => {
        request.criminalReview = { result: 'CLEAR', reviewedBy: reviewer, reviewedAt: at(reviewDate, 10) };
      };

      if (status === 'UNDER_REVIEW') {
        if (type !== 'CONVERSION') {
          if (type === 'RENEWAL' && k % 2 === 0) clear();
          if (type === 'NEW' && k >= 6) {
            if (k === 9) {
              request.criminalReview = { result: 'HAS_RECORD', note: 'قضية سرقة مركبة صادر فيها حكم نهائي.', reviewedBy: reviewer, reviewedAt: clock.now().toISOString() };
            } else clear();
          }
        }
        continue;
      }
      if (status === 'REJECTED') {
        const reason = type === 'CONVERSION' ? 'صورة الرخصة الورقية غير واضحة' : pick(['مستندات منتهية الصلاحية', 'الحالة الجنائية لا تسمح', 'البيانات لا تطابق المستندات']);
        request.rejectionReason = reason;
        pushHistory(request, 'REJECTED', at(reviewDate, 11), reviewer, reason);
        continue;
      }
      if (type === 'CONVERSION') {
        pushHistory(request, 'ACTIVATED', at(reviewDate, 11), reviewer);
        issueDocument(db, request, reviewDate, 'CONVERSION');
        continue;
      }
      if (type === 'RENEWAL') {
        clear();
        pushHistory(request, 'ISSUED', at(reviewDate, 11), reviewer);
        const old = db.documents.find((d) => d.licenseNo === request.renewedLicenseNo);
        if (old) old.status = 'REPLACED';
        issueDocument(db, request, reviewDate, 'RENEWAL');
        continue;
      }

      // NEW requests that passed review.
      clear();
      let eyeDate: IsoDate;
      if (status === 'EYE_EXAM_SCHEDULED') eyeDate = k < 3 ? today : k < 5 ? addDays(today, -(k - 2)) : addDays(today, k - 3);
      else if (status === 'EYE_EXAM_FAILED') eyeDate = addDays(today, -int(2, 12));
      else if (status === 'ISSUED') eyeDate = addDays(createdDate, 4);
      else eyeDate = addDays(today, -int(14, 20));
      bookSlot(db, request, slotOn('EYE', eyeDate));
      eyeDate = request.eyeExam?.date ?? eyeDate;
      pushHistory(request, 'EYE_EXAM_SCHEDULED', at(reviewDate, 11), reviewer);
      if (status === 'EYE_EXAM_SCHEDULED') continue;
      if (status === 'EYE_EXAM_FAILED') {
        setResult(eyeDate, k === 1 ? 'ABSENT' : 'FAIL');
        pushHistory(request, 'EYE_EXAM_FAILED', at(eyeDate, 13), reviewer);
        request.pendingExamType = 'EYE';
        request.retryAvailableFrom = addDays(eyeDate, db.settings.retestWaitDays);
        continue;
      }
      setResult(eyeDate, 'PASS');
      let drivingDate: IsoDate;
      if (status === 'DRIVING_EXAM_SCHEDULED') drivingDate = k < 2 ? today : addDays(today, int(1, 9));
      else if (status === 'DRIVING_EXAM_FAILED') drivingDate = addDays(today, -int(2, 9));
      else if (status === 'AWAITING_ISSUANCE') drivingDate = addDays(today, -k - 1);
      else drivingDate = addDays(eyeDate, 8);
      bookSlot(db, request, slotOn('DRIVING', drivingDate));
      drivingDate = request.drivingExam?.date ?? drivingDate;
      pushHistory(request, 'DRIVING_EXAM_SCHEDULED', at(eyeDate, 13), systemActor);
      if (status === 'DRIVING_EXAM_SCHEDULED') continue;
      if (status === 'DRIVING_EXAM_FAILED') {
        setResult(drivingDate, 'FAIL');
        pushHistory(request, 'DRIVING_EXAM_FAILED', at(drivingDate, 13), reviewer);
        request.pendingExamType = 'DRIVING';
        request.retryAvailableFrom = addDays(drivingDate, db.settings.retestWaitDays);
        continue;
      }
      setResult(drivingDate, 'PASS');
      request.scheduledIssueDate = addDays(drivingDate, 7);
      pushHistory(request, 'AWAITING_ISSUANCE', at(drivingDate, 13), reviewer);
      if (status === 'AWAITING_ISSUANCE') continue;
      pushHistory(request, 'ISSUED', at(request.scheduledIssueDate, 8), systemActor);
      issueDocument(db, request, request.scheduledIssueDate, 'NEW');
    }
  }
  // Historic failures so pass rates are realistic.
  for (let i = 0; i < 18; i += 1) {
    const date = addDays(today, -int(5, 60));
    const slot = slotOn(i % 3 === 0 ? 'DRIVING' : 'EYE', date);
    db.bookings.push({ id: nextId(db, 'booking'), requestId: 'archived', slotId: slot.id, type: slot.type, date: slot.date, time: slot.time, center: slot.center, result: i % 5 === 0 ? 'ABSENT' : 'FAIL', resultAt: at(date, 13) });
  }
  // A suspended and an expired licence for the records screen.
  const suspendTarget = db.documents.find((d) => d.status === 'ACTIVE' && d.source === 'NEW');
  if (suspendTarget) {
    suspendTarget.status = 'SUSPENDED';
    suspendTarget.suspensionReason = 'قرار من النيابة العامة بسحب الرخصة مؤقتاً';
  }
  const expiredCitizen = activeCitizens[activeCitizens.length - 1];
  if (expiredCitizen) {
    const expiredIssue = addDays(addYears(today, -10), -int(20, 200));
    db.documents.push({
      id: nextId(db, 'doc'), licenseNo: makeLicenseNo(db, 'A'), category: 'A', citizen: expiredCitizen, issueDate: expiredIssue,
      expiryDate: addYears(expiredIssue, 10), status: 'EXPIRED', source: 'CONVERSION', requestNo: nextNumber(db, 'request'), qrPayload: `LYTRF|expired|${expiredCitizen.nationalId}`,
    });
  }

  /* ---------- violations & payments ---------- */
  const activeLaws = db.laws.filter((l) => l.active);
  for (let i = 0; i < 160; i += 1) {
    const citizen = pick(activeCitizens);
    const law = pick(activeLaws);
    const doc = db.documents.find((d) => d.citizen.id === citizen.id);
    const city = citizen.city;
    const when = new Date(clock.now().getTime() - int(1, 60 * 24) * 3_600_000);
    const paid = rnd() < 0.58;
    const violation = {
      id: nextId(db, 'vio'),
      violationNo: nextNumber(db, 'violation'),
      citizenName: citizen.name,
      nationalId: citizen.nationalId,
      ...(doc ? { licenseNo: doc.licenseNo } : {}),
      ...(rnd() < 0.8 ? { plateNo: `${int(1, 99)}-${int(10000, 999999)}` } : {}),
      articleNumber: law.number,
      articleTitle: law.title,
      amount: law.fine,
      status: paid ? ('PAID' as const) : ('UNPAID' as const),
      at: when.toISOString(),
      location: `${city} — ${pick(STREETS[city])}`,
      officerName: pick(officers).fullName,
    };
    db.violations.push(violation);
    if (paid) {
      const paidAt = new Date(Math.min(clock.now().getTime() - 3_600_000, when.getTime() + int(1, 240) * 3_600_000));
      db.payments.push({
        id: nextId(db, 'pay'),
        receiptNo: nextNumber(db, 'receipt'),
        violationNo: violation.violationNo,
        citizenName: citizen.name,
        amount: violation.amount,
        paidAt: paidAt.toISOString(),
      });
    }
  }

  /* ---------- incidents ---------- */
  const incidentPlan: [Incident['status'], number][] = [['NEW', 4], ['IN_PROGRESS', 4], ['CLOSED', 6]];
  let ii = 0;
  for (const [status, count] of incidentPlan) {
    for (let k = 0; k < count; k += 1) {
      const city: City = pick(CITIES);
      const [lat0, lng0] = CITY_COORDS[city];
      const lat = lat0 + (rnd() - 0.5) * 0.02;
      const lng = lng0 + (rnd() - 0.5) * 0.02;
      const minutesAgo = status === 'NEW' ? int(3, 50) : status === 'IN_PROGRESS' ? int(40, 180) : int(300, 4000);
      const createdAt = new Date(clock.now().getTime() - minutesAgo * 60_000).toISOString();
      const reporter = pick(activeCitizens);
      const nearest = [...db.units].sort((a, b) => distanceKm(a.lat, a.lng, lat, lng) - distanceKm(b.lat, b.lng, lat, lng))[0];
      const assign = nearest && !(status === 'NEW' && k === 0);
      db.incidents.push({
        id: `inc-${ii + 1}`,
        incidentNo: nextNumber(db, 'incident'),
        description: pick(INCIDENT_TEXT),
        hasInjuries: rnd() < 0.4,
        lat,
        lng,
        locationLabel: `${city} — ${pick(STREETS[city])}`,
        status,
        createdAt,
        reporterName: reporter.name,
        reporterPhone: reporter.phone,
        images: Array.from({ length: int(0, 3) }, (_, n) => incidentPhoto(ii * 3 + n)),
        ...(assign
          ? { assignedUnitId: nearest.id, assignedUnitName: nearest.name, distanceKm: Math.round(distanceKm(nearest.lat, nearest.lng, lat, lng) * 10) / 10 }
          : {}),
        assignmentLog: assign ? [{ at: createdAt, unitName: nearest.name, by: '', manual: false }] : [],
      });
      ii += 1;
    }
  }

  // Units handling an incident are busy (as the officer app reports live).
  for (const unit of db.units) {
    if (db.incidents.some((i) => i.status === 'IN_PROGRESS' && i.assignedUnitId === unit.id)) unit.status = 'BUSY';
  }

  /* ---------- an identity-correction request awaiting review ---------- */
  const corrector = active[1];
  if (corrector) {
    db.corrections.push({
      id: 'corr-1',
      citizenId: corrector.id,
      status: 'PENDING',
      reason: 'خطأ في تاريخ الميلاد عند التسجيل',
      createdAt: new Date(clock.now().getTime() - 5 * 3_600_000).toISOString(),
      current: { name: corrector.name, nationalId: corrector.nationalId, birthDate: corrector.birthDate },
      requested: { birthDate: addDays(corrector.birthDate, 1) },
    });
  }

  /* ---------- notifications ---------- */
  const newestPending = pending[0];
  const firstIncident = db.incidents.find((i) => i.status === 'NEW' && i.hasInjuries) ?? db.incidents[0];
  const firstReview = db.requests.find((r) => r.status === 'UNDER_REVIEW');
  const minutesAgo = (m: number) => new Date(clock.now().getTime() - m * 60_000).toISOString();
  db.notifications = [
    ...(firstIncident ? [{ id: 'n1', title: 'بلاغ حادث جديد', body: `ورد بلاغ رقم ${firstIncident.incidentNo} في ${firstIncident.locationLabel}.`, at: minutesAgo(6), read: false, link: `/incidents?id=${firstIncident.id}` }] : []),
    ...(newestPending ? [{ id: 'n2', title: 'طلب حساب جديد', body: `طلب حساب من ${newestPending.name.first} ${newestPending.name.family} بانتظار الاعتماد.`, at: minutesAgo(35), read: false, link: `/accounts?id=${newestPending.id}` }] : []),
    ...(firstReview ? [{ id: 'n3', title: 'طلب رخصة قيد المراجعة', body: `الطلب رقم ${firstReview.requestNo} بانتظار المراجعة.`, at: minutesAgo(80), read: false, link: `/licenses?id=${firstReview.id}` }] : []),
    { id: 'n4', title: 'نتائج امتحانات اليوم', body: 'توجد نتائج امتحانات بانتظار التسجيل.', at: minutesAgo(180), read: true, link: '/exams' },
    { id: 'n5', title: 'رخص تصدر قريباً', body: 'توجد رخص مجدولة للإصدار خلال الأسبوع.', at: minutesAgo(60 * 26), read: true, link: '/issuance' },
  ];

  return db;
}
