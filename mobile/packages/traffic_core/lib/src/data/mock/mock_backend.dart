import 'dart:typed_data';

import '../../domain/enums.dart';
import '../../domain/models.dart';
import '../../util/clock.dart';
import '../../util/format.dart';
import '../../util/geo.dart';
import '../../domain/police_models.dart';
import 'mock_police.dart';

/// Server-side state of a citizen account in the mock.
class MockAccount {
  MockAccount({
    required this.id,
    required this.name,
    required this.nationalId,
    required this.phone,
    required this.birthDate,
    required this.city,
    required this.password,
    required this.status,
    required this.requestNo,
    this.rejectionReason,
  });

  final String id;
  final PersonName name;
  final String nationalId;
  String phone;
  final DateTime birthDate;
  final String city;
  String password;
  AccountStatus status;
  final String requestNo;
  final String? rejectionReason;
  NotificationPrefs prefs = const NotificationPrefs(requests: true, exams: true, violations: true);

  CitizenProfile toProfile() => CitizenProfile(
        id: id,
        name: name,
        nationalId: nationalId,
        gender: nationalId.startsWith('2') ? Gender.female : Gender.male,
        phone: phone,
        birthDate: birthDate,
        city: city,
        accountStatus: status,
      );
}

/// In-memory backend shared by every mock repository. Seed data is realistic
/// Libyan data generated relative to "today" (spec §0.6).
class MockBackend {
  MockBackend() {
    _seed();
    _seedPolice();
  }

  /// Fixed OTP accepted by the mock (documented in the README).
  static const mockOtp = '123456';
  static const maxLoginAttempts = 5;
  static const lockDuration = Duration(minutes: 5);
  static const centers = ['مركز طرابلس للفحص والامتحانات', 'مركز سوق الجمعة للترخيص', 'مركز أبو سليم للترخيص'];

  final accounts = <MockAccount>[];
  final requests = <String, List<LicenseRequest>>{};
  final licenses = <String, List<LicenseDocument>>{};
  final violations = <String, List<Violation>>{};
  final receipts = <String, List<PaymentReceipt>>{};
  final notifications = <String, List<AppNotification>>{};
  final laws = <LawArticle>[];
  final uploads = <String, UploadedFile>{};
  final otpTokens = <String, String>{};

  /// Identity-correction requests per account (reviewed by the administration).
  final corrections = <String, List<ProfileCorrection>>{};

  /// Number of postponed appointments per request id and exam type.
  final postponements = <String, int>{};

  AppSettings settings = const AppSettings(
    emergencyNumber: '1515',
    contactNumber: '0213334455',
    minAgeA: 18,
    minAgeB: 21,
    licenseValidityYears: 10,
    birthCertValidityDays: 365,
    criminalCertValidityDays: 180,
    retestWaitDays: 7,
  );

  String? sessionAccountId;
  int failedAttempts = 0;
  DateTime? lockedUntil;
  int _seq = 4300;
  int _licenseSeq = 400100;

  String nextNumber() => '${Clock.now().year}${(++_seq).toString().padLeft(6, '0')}';
  String nextLicenseNo(LicenseCategory c) => '${c.wire}${(_licenseSeq += 7).toString().padLeft(8, '0')}';

  MockAccount? get sessionAccount => accounts.where((a) => a.id == sessionAccountId).firstOrNull;

  /* --------------------------- development hooks --------------------------- */

  /// Simulates the administration approving every pending account (spec §1.4 «اعتماد وهمي»).
  int approvePendingAccounts() {
    var n = 0;
    for (final a in accounts.where((a) => a.status == AccountStatus.pending)) {
      a.status = AccountStatus.active;
      n++;
    }
    return n;
  }

  /// Moves the signed-in citizen's most recent open request one step along its path,
  /// the way the admin platform would (review → eye exam → driving exam → issuance).
  bool advanceActiveRequest() {
    final id = sessionAccountId;
    if (id == null) return false;
    final list = requests[id] ?? [];
    final open = list.where((r) => r.isOpen && r.status != RequestStatus.rejected).toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    if (open.isEmpty) return false;
    final r = open.first;
    final now = Clock.now();
    final today = Clock.today();
    LicenseRequest next;
    switch ((r.type, r.status)) {
      case (RequestType.newLicense, RequestStatus.underReview):
        next = _copy(r, RequestStatus.eyeExamScheduled,
            eyeExam: ExamBooking(type: ExamType.eye, dateTime: today.add(const Duration(days: 2, hours: 9)), center: centers[0]));
      case (RequestType.newLicense, RequestStatus.eyeExamScheduled):
        final eye = r.eyeExam!;
        next = _copy(r, RequestStatus.drivingExamScheduled,
            eyeExam: ExamBooking(type: ExamType.eye, dateTime: eye.dateTime, center: eye.center, result: ExamResult.pass),
            drivingExam: ExamBooking(type: ExamType.driving, dateTime: today.add(const Duration(days: 8, hours: 10)), center: centers[0]));
      case (RequestType.newLicense, RequestStatus.drivingExamScheduled):
        final d = r.drivingExam!;
        next = _copy(r, RequestStatus.awaitingIssuance,
            drivingExam: ExamBooking(type: ExamType.driving, dateTime: d.dateTime, center: d.center, result: ExamResult.pass),
            scheduledIssueDate: today.add(const Duration(days: 7)));
      case (_, RequestStatus.underReview) when r.type == RequestType.conversion:
        next = _copy(r, RequestStatus.activated);
        _issue(id, r, now);
      case (_, RequestStatus.underReview):
      case (_, RequestStatus.awaitingIssuance):
        next = _copy(r, RequestStatus.issued);
        _issue(id, r, now);
      default:
        return false;
    }
    list[list.indexOf(r)] = next;
    return true;
  }

  /* ------------------------------- helpers ------------------------------- */

  LicenseRequest _copy(
    LicenseRequest r,
    RequestStatus status, {
    ExamBooking? eyeExam,
    ExamBooking? drivingExam,
    DateTime? scheduledIssueDate,
    String? rejectionReason,
  }) =>
      LicenseRequest(
        id: r.id,
        requestNo: r.requestNo,
        type: r.type,
        category: r.category,
        status: status,
        createdAt: r.createdAt,
        history: [...r.history, StatusEntry(status, Clock.now())],
        passportName: r.passportName,
        contactPhone: r.contactPhone,
        documents: r.documents,
        rejectionReason: rejectionReason,
        scheduledIssueDate: scheduledIssueDate ?? r.scheduledIssueDate,
        eyeExam: eyeExam ?? r.eyeExam,
        drivingExam: drivingExam ?? r.drivingExam,
        paperLicenseNumber: r.paperLicenseNumber,
        renewedLicenseNo: r.renewedLicenseNo,
      );

  void _issue(String accountId, LicenseRequest r, DateTime at) {
    final acc = accounts.firstWhere((a) => a.id == accountId);
    final list = licenses.putIfAbsent(accountId, () => []);
    if (r.renewedLicenseNo != null) {
      final i = list.indexWhere((l) => l.licenseNo == r.renewedLicenseNo);
      if (i >= 0) list[i] = _withStatus(list[i], DocumentStatus.replaced);
    }
    list.add(_licence(acc, r.category, dateOnly(at)));
  }

  LicenseDocument _withStatus(LicenseDocument d, DocumentStatus s) => LicenseDocument(
        id: d.id,
        licenseNo: d.licenseNo,
        category: d.category,
        holderName: d.holderName,
        nationalId: d.nationalId,
        issueDate: d.issueDate,
        expiryDate: d.expiryDate,
        status: s,
        qrPayload: d.qrPayload,
      );

  LicenseDocument _licence(MockAccount acc, LicenseCategory c, DateTime issue) {
    final no = nextLicenseNo(c);
    final expiry = DateTime(issue.year + settings.licenseValidityYears, issue.month, issue.day);
    return LicenseDocument(
      id: 'doc-$no',
      licenseNo: no,
      category: c,
      holderName: acc.name,
      nationalId: acc.nationalId,
      issueDate: issue,
      expiryDate: expiry,
      status: expiry.isBefore(Clock.today()) ? DocumentStatus.expired : DocumentStatus.active,
      qrPayload: mockQrFor(no, acc.nationalId, issue),
    );
  }

  UploadedFile sampleFile(String name) {
    final f = UploadedFile(id: 'up-${uploads.length + 1}', fileName: name, bytes: Uint8List(0));
    uploads[f.id] = f;
    return f;
  }

  /* -------------------------------- seed -------------------------------- */

  void _seed() {
    final today = Clock.today();
    DateTime ago(int days, [int hour = 10]) => today.subtract(Duration(days: days)).add(Duration(hours: hour));

    MockAccount add(String id, PersonName n, String nid, String phone, DateTime birth, String city, AccountStatus s, {String? reason}) {
      final a = MockAccount(
        id: id,
        name: n,
        nationalId: nid,
        phone: phone,
        birthDate: birth,
        city: city,
        password: 'Test1234',
        status: s,
        requestNo: nextNumber(),
        rejectionReason: reason,
      );
      accounts.add(a);
      return a;
    }

    const demoName = PersonName(first: 'محمد', father: 'علي', grandfather: 'سالم', family: 'الورفلي');
    final demo = add('acc-1', demoName, '119980314527', '0912345678', DateTime(1998, 3, 14), 'سوق الجمعة', AccountStatus.active);
    const dup = PersonName(first: 'أحمد', father: 'محمد', grandfather: 'علي', family: 'الترهوني');
    add('acc-2', dup, '119950722110', '0921111111', DateTime(1995, 7, 22), 'أبو سليم', AccountStatus.active);
    add('acc-3', dup, '120010205874', '0942222222', DateTime(2001, 2, 5), 'حي الأندلس', AccountStatus.active);
    add('acc-4', const PersonName(first: 'سالم', father: 'فرج', grandfather: 'مفتاح', family: 'الككلي'), '119990901236',
        '0913333333', DateTime(1999, 9, 1), 'عين زارة', AccountStatus.pending);
    add('acc-5', const PersonName(first: 'هدى', father: 'عبدالله', grandfather: 'ميلاد', family: 'البرعصي'), '220000417365',
        '0924444444', DateTime(2000, 4, 17), 'قصر بن غشير', AccountStatus.rejected,
        reason: 'البيانات المدخلة لا تطابق السجل المدني');
    add('acc-6', const PersonName(first: 'خالد', father: 'عمر', grandfather: 'نوري', family: 'المنقوش'), '119870611452',
        '0915555555', DateTime(1987, 6, 11), 'خلة الفرجان', AccountStatus.suspended);

    // Licences: an old A licence (expires in a few weeks → renewal is relevant).
    final oldIssue = DateTime(today.year - 10, today.month, today.day).add(const Duration(days: 20));
    licenses[demo.id] = [_licence(demo, LicenseCategory.a, oldIssue)];

    UploadedFile f(String n) => sampleFile(n);
    List<RequestDocument> docs(DateTime created) => [
          RequestDocument(type: FileType.idOrPassport, file: f('passport.jpg')),
          RequestDocument(type: FileType.birthCert, file: f('birth.jpg'), issueDate: created.subtract(const Duration(days: 40))),
          RequestDocument(type: FileType.residenceCert, file: f('residence.jpg')),
          RequestDocument(type: FileType.personalPhoto, file: f('photo.jpg')),
          RequestDocument(
              type: FileType.criminalRecordCert,
              file: f('criminal.jpg'),
              issueDate: created.subtract(const Duration(days: 20)),
              certificateNumber: '734512/${today.year}'),
        ];

    final c1 = DateTime(oldIssue.year, oldIssue.month, oldIssue.day).subtract(const Duration(days: 45));
    final c2 = ago(9);
    final c3 = ago(24);
    requests[demo.id] = [
      LicenseRequest(
        id: 'req-1',
        requestNo: nextNumber(),
        type: RequestType.newLicense,
        category: LicenseCategory.a,
        status: RequestStatus.issued,
        createdAt: c1,
        history: [
          StatusEntry(RequestStatus.underReview, c1),
          StatusEntry(RequestStatus.rejected, c1.add(const Duration(days: 2))),
          StatusEntry(RequestStatus.underReview, c1.add(const Duration(days: 4))),
          StatusEntry(RequestStatus.eyeExamScheduled, c1.add(const Duration(days: 6))),
          StatusEntry(RequestStatus.drivingExamScheduled, c1.add(const Duration(days: 13))),
          StatusEntry(RequestStatus.awaitingIssuance, c1.add(const Duration(days: 38))),
          StatusEntry(RequestStatus.issued, oldIssue),
        ],
        passportName: demoName,
        contactPhone: demo.phone,
        documents: docs(c1),
        eyeExam: ExamBooking(type: ExamType.eye, dateTime: c1.add(const Duration(days: 12, hours: 9)), center: centers[0], result: ExamResult.pass),
        drivingExam: ExamBooking(type: ExamType.driving, dateTime: c1.add(const Duration(days: 31, hours: 10)), center: centers[0], result: ExamResult.pass),
      ),
      LicenseRequest(
        id: 'req-2',
        requestNo: nextNumber(),
        type: RequestType.newLicense,
        category: LicenseCategory.b,
        status: RequestStatus.eyeExamScheduled,
        createdAt: c2,
        history: [StatusEntry(RequestStatus.underReview, c2), StatusEntry(RequestStatus.eyeExamScheduled, c2.add(const Duration(days: 2)))],
        passportName: demoName,
        contactPhone: demo.phone,
        documents: docs(c2),
        eyeExam: ExamBooking(type: ExamType.eye, dateTime: today.add(const Duration(days: 3, hours: 9)), center: centers[0]),
      ),
      LicenseRequest(
        id: 'req-3',
        requestNo: nextNumber(),
        type: RequestType.renewal,
        category: LicenseCategory.a,
        status: RequestStatus.rejected,
        createdAt: c3,
        history: [StatusEntry(RequestStatus.underReview, c3), StatusEntry(RequestStatus.rejected, c3.add(const Duration(days: 1)))],
        passportName: demoName,
        contactPhone: demo.phone,
        documents: docs(c3.subtract(const Duration(days: 200))),
        rejectionReason: 'شهادة الحالة الجنائية منتهية الصلاحية',
        renewedLicenseNo: licenses[demo.id]!.first.licenseNo,
      ),
    ];
    // Historic exam attempt (failed driving) for the records screen.
    _extraResults[demo.id] = [
      ExamBooking(type: ExamType.driving, dateTime: c1.add(const Duration(days: 20, hours: 10)), center: centers[0], result: ExamResult.fail),
    ];

    // Laws.
    const lawData = <(int, String, String, double)>[
      (12, 'speed', 'تجاوز السرعة المقررة بما لا يزيد على 20 كم/س', 50),
      (13, 'speed', 'تجاوز السرعة المقررة بأكثر من 20 كم/س', 150),
      (14, 'speed', 'تجاوز السرعة المقررة بأكثر من 40 كم/س', 300),
      (21, 'signals', 'تجاوز الإشارة الضوئية الحمراء', 250),
      (22, 'signals', 'عدم إعطاء الأولوية للمشاة عند المعابر', 100),
      (23, 'signals', 'عدم الالتزام بإشارة شرطي المرور', 150),
      (24, 'signals', 'السير في عكس الاتجاه', 300),
      (31, 'documents', 'القيادة دون رخصة قيادة', 500),
      (32, 'documents', 'القيادة برخصة منتهية الصلاحية', 100),
      (33, 'documents', 'قيادة مركبة من غير الفئة المرخص بها', 300),
      (41, 'safety', 'عدم ربط حزام الأمان', 50),
      (42, 'safety', 'استخدام الهاتف المحمول أثناء القيادة', 100),
      (43, 'safety', 'قيادة مركبة غير صالحة فنياً', 200),
      (45, 'safety', 'القيادة تحت تأثير المسكرات', 1000),
      (51, 'parking', 'الوقوف في مكان ممنوع الوقوف فيه', 30),
      (52, 'parking', 'الوقوف في الأماكن المخصصة لذوي الإعاقة', 100),
      (54, 'parking', 'الوقوف على الأرصفة', 30),
      (61, 'load', 'تجاوز الحمولة المقررة للمركبة', 200),
      (62, 'load', 'عدم تغطية الحمولة القابلة للتطاير', 100),
    ];
    for (final (n, topic, title, fine) in lawData) {
      laws.add(LawArticle(
        id: 'law-$n',
        number: n,
        topic: topic,
        title: title,
        fine: fine,
        text: 'يُعاقب بغرامة مالية كل سائق ثبت عليه $title، وتُضاعف الغرامة عند تكرار المخالفة خلال سنة من تاريخ المخالفة الأولى، دون الإخلال بأي عقوبة أشد ينص عليها قانون آخر.',
      ));
    }

    // Violations: two unpaid, two paid.
    LawArticle law(int n) => laws.firstWhere((l) => l.number == n);
    Violation v(String id, int article, DateTime at, String loc, {String? receipt}) => Violation(
          id: id,
          violationNo: nextNumber(),
          articleId: law(article).id,
          articleNumber: article,
          articleTitle: law(article).title,
          at: at,
          location: loc,
          amount: law(article).fine,
          status: receipt == null ? ViolationStatus.unpaid : ViolationStatus.paid,
          receiptNo: receipt,
        );
    final r1 = nextNumber();
    final r2 = nextNumber();
    violations[demo.id] = [
      v('vio-1', 13, ago(5, 18), 'أبو سليم — طريق المطار'),
      v('vio-2', 41, ago(12, 8), 'سوق الجمعة — شارع عمر بن الخطاب'),
      v('vio-3', 51, ago(40, 13), 'سوق الجمعة — طريق المعهد', receipt: r1),
      v('vio-4', 42, ago(75, 17), 'حي الأندلس — الطريق الساحلي', receipt: r2),
    ];
    receipts[demo.id] = [
      PaymentReceipt(receiptNo: r1, violationNo: violations[demo.id]![2].violationNo, amount: 30, paidAt: ago(38, 11)),
      PaymentReceipt(receiptNo: r2, violationNo: violations[demo.id]![3].violationNo, amount: 100, paidAt: ago(70, 9)),
    ];

    notifications[demo.id] = [
      AppNotification(id: 'n1', title: 'موعد امتحان النظر', body: 'تم تحديد موعد امتحان النظر للطلب ${requests[demo.id]![1].requestNo}.', at: ago(7, 11), read: false, route: '/exams'),
      AppNotification(id: 'n2', title: 'مخالفة جديدة', body: 'سُجّلت عليك مخالفة: ${law(13).title}.', at: ago(5, 19), read: false, route: '/violations/vio-1'),
      AppNotification(id: 'n3', title: 'رفض طلب التجديد', body: 'تم رفض طلب التجديد. افتح الطلب لمعرفة السبب وتصحيحه.', at: ago(23, 12), read: true, route: '/requests/req-3'),
      AppNotification(id: 'n4', title: 'رخصتك تقترب من الانتهاء', body: 'تنتهي رخصتك من الفئة A قريباً. يمكنك تقديم طلب تجديد.', at: ago(2, 9), read: false, route: '/records'),
    ];
  }

  /* ------------------------------- police ------------------------------- */

  final officers = <MockOfficer>[];
  final incidents = <MockIncident>[];

  /// violation id → (officer id, recorded at) for violations recorded by officers.
  final recordedBy = <String, (String, DateTime)>{};
  String? officerSessionId;

  MockOfficer? get sessionOfficer => officers.where((o) => o.id == officerSessionId).firstOrNull;

  /// All licences across citizens (police lookups).
  Iterable<LicenseDocument> get allLicenses => licenses.values.expand((l) => l);

  void _seedPolice() {
    final today = Clock.today();
    officers.addAll([
      MockOfficer(id: 'off-1', fullName: 'الملازم أول عادل منصور الطاهر الزوي', employeeNo: '20100', password: 'Officer@2026',
          unitName: 'دورية سوق الجمعة', unitLocation: const GeoPoint(32.8948, 13.2361)),
      MockOfficer(id: 'off-2', fullName: 'المساعد جمعة ميلاد فرج الدرسي', employeeNo: '20113', password: 'Officer@2026',
          unitName: 'دورية أبو سليم', unitLocation: const GeoPoint(32.8429, 13.1872)),
    ]);

    // Licences in every status for the lookup screen.
    final a2 = accounts.firstWhere((a) => a.id == 'acc-2');
    final a3 = accounts.firstWhere((a) => a.id == 'acc-3');
    final a6 = accounts.firstWhere((a) => a.id == 'acc-6');
    licenses[a2.id] = [
      _withStatus(_licence(a2, LicenseCategory.a, DateTime(today.year - 12, 3, 4)), DocumentStatus.replaced),
      _licence(a2, LicenseCategory.a, DateTime(today.year - 2, 3, 4)),
    ];
    licenses[a3.id] = [_withStatus(_licence(a3, LicenseCategory.a, DateTime(today.year - 3, 9, 20)), DocumentStatus.suspended)];
    licenses[a6.id] = [_licence(a6, LicenseCategory.b, DateTime(today.year - 11, 5, 2))];

    DateTime minutesAgo(int m) => Clock.now().subtract(Duration(minutes: m));
    final reporters = accounts.where((a) => a.status == AccountStatus.active).toList();
    void add(String desc, bool injuries, GeoPoint at, String label, IncidentStatus status, int minutes,
        {int photos = 0, String? unit, String? note}) {
      final r = reporters[incidents.length % reporters.length];
      incidents.add(MockIncident(
        id: 'inc-${incidents.length + 1}',
        incidentNo: nextNumber(),
        description: desc,
        hasInjuries: injuries,
        location: at,
        locationLabel: label,
        status: status,
        reportedAt: minutesAgo(minutes),
        reporterName: r.name.full,
        reporterPhone: r.phone,
        photos: List.generate(photos, (_) => Uint8List(0)),
        assignedUnit: unit,
        closeNote: note,
      ));
    }

    add('تصادم بين سيارتين عند الإشارة الضوئية، وتوقف جزئي لحركة السير.', true, const GeoPoint(32.8790, 13.1960),
        'أبو سليم — طريق المطار قرب جسر الفرناج', IncidentStatus.newReport, 6, photos: 2, unit: 'دورية سوق الجمعة');
    add('انقلاب سيارة نقل خفيف على جانب الطريق، والسائق خارج المركبة.', false, const GeoPoint(32.8650, 13.2350),
        'عين زارة — الطريق الدائري الثالث', IncidentStatus.newReport, 18, photos: 1, unit: 'دورية سوق الجمعة');
    add('اصطدام مركبة بحاجز الطريق بعد انزلاقها بسبب الأمطار.', false, const GeoPoint(32.9010, 13.2700),
        'سوق الجمعة — طريق الشط', IncidentStatus.newReport, 41, unit: 'دورية سوق الجمعة');
    add('حادث دهس لأحد المشاة عند معبر غير منظم.', true, const GeoPoint(32.8830, 13.1700),
        'سوق الجمعة — شارع عمر بن الخطاب', IncidentStatus.inProgress, 75, unit: 'دورية سوق الجمعة');
    add('تصادم متعدد بين ثلاث مركبات وازدحام شديد في الاتجاهين.', false, const GeoPoint(32.8500, 13.1500),
        'قصر بن غشير — طريق السواني', IncidentStatus.inProgress, 130, photos: 3, unit: 'دورية سوق الجمعة');
    add('سيارة متوقفة وسط الطريق بعد حادث بسيط، ولا توجد أضرار جسدية.', false, const GeoPoint(32.8872, 13.1913),
        'سوق الجمعة — طريق المعهد', IncidentStatus.closed, 400, unit: 'دورية سوق الجمعة', note: 'تم سحب المركبة وفتح الطريق.');
  }

  IncomingIncident incomingView(MockIncident i, GeoPoint from) => IncomingIncident(
        id: i.id,
        incidentNo: i.incidentNo,
        description: i.description,
        hasInjuries: i.hasInjuries,
        location: i.location,
        locationLabel: i.locationLabel,
        status: i.status,
        reportedAt: i.reportedAt,
        reporterName: i.reporterName,
        reporterPhone: i.reporterPhone,
        photos: i.photos,
        distanceKm: (distanceKm(from, i.location) * 10).round() / 10,
        assignedUnit: i.assignedUnit,
        closeNote: i.closeNote,
      );

  final _extraResults = <String, List<ExamBooking>>{};
  List<ExamBooking> extraResults(String accountId) => _extraResults[accountId] ?? const [];
}
