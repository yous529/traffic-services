// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appStateLine => 'دولة ليبيا • الخدمات المرورية الرقمية';

  @override
  String get citizenAppTitle => 'تطبيق المواطن';

  @override
  String get logoLabel => 'شعار الخدمات المرورية';

  @override
  String currency(String amount) {
    return '$amount د.ل';
  }

  @override
  String get am => 'ص';

  @override
  String get pm => 'م';

  @override
  String get commonRetry => 'إعادة المحاولة';

  @override
  String get commonCancel => 'إلغاء';

  @override
  String get commonConfirm => 'تأكيد';

  @override
  String get commonNext => 'التالي';

  @override
  String get commonBack => 'رجوع';

  @override
  String get commonSave => 'حفظ';

  @override
  String get commonClose => 'إغلاق';

  @override
  String get commonDone => 'تم';

  @override
  String get commonLoading => 'جارٍ التحميل';

  @override
  String get commonOptional => 'اختياري';

  @override
  String get commonEdit => 'تعديل';

  @override
  String get commonNone => '—';

  @override
  String get commonYes => 'نعم';

  @override
  String get commonNo => 'لا';

  @override
  String stepOf(String current, String total) {
    return 'الخطوة $current من $total';
  }

  @override
  String get stepDone => 'مكتملة';

  @override
  String get stepCurrent => 'الحالية';

  @override
  String get stepUpcoming => 'قادمة';

  @override
  String get systemEmptyTitle => 'لا توجد بيانات';

  @override
  String get systemEmptyBody => 'لا توجد عناصر لعرضها حالياً.';

  @override
  String get systemErrorTitle => 'حدث خطأ غير متوقع';

  @override
  String get systemErrorBody => 'تعذّر إكمال العملية. حاول مرة أخرى.';

  @override
  String get systemOfflineTitle => 'تعذّر الاتصال';

  @override
  String get systemOfflineBody => 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة.';

  @override
  String get actionFailed => 'تعذّر تنفيذ العملية. حاول مرة أخرى.';

  @override
  String get toastSuccess => 'نجاح';

  @override
  String get toastWarning => 'تنبيه';

  @override
  String get toastError => 'خطأ';

  @override
  String get vRequired => 'هذا الحقل مطلوب';

  @override
  String get vNationalId => 'الرقم الوطني 12 رقماً ويبدأ بـ 1 أو 2';

  @override
  String get vPhone => 'رقم الهاتف 10 أرقام ويبدأ بـ 09';

  @override
  String get vPassword => 'كلمة المرور 8 أحرف على الأقل وتحتوي حرفاً ورقماً';

  @override
  String get vPasswordMatch => 'كلمتا المرور غير متطابقتين';

  @override
  String get vOtp => 'رمز التحقق 6 أرقام';

  @override
  String get vDate => 'اختر التاريخ';

  @override
  String get vFutureDate => 'لا يمكن أن يكون التاريخ في المستقبل';

  @override
  String get vDescriptionShort => 'اكتب وصفاً لا يقل عن 10 أحرف';

  @override
  String get fieldNameOrPhone => 'الاسم الرباعي أو رقم الهاتف';

  @override
  String get fieldPassword => 'كلمة المرور';

  @override
  String get fieldPasswordConfirm => 'تأكيد كلمة المرور';

  @override
  String get fieldNewPassword => 'كلمة المرور الجديدة';

  @override
  String get fieldCurrentPassword => 'كلمة المرور الحالية';

  @override
  String get fieldFirstName => 'الاسم';

  @override
  String get fieldFatherName => 'اسم الأب';

  @override
  String get fieldGrandfatherName => 'اسم الجد';

  @override
  String get fieldFamilyName => 'اللقب';

  @override
  String get fieldNationalId => 'الرقم الوطني';

  @override
  String get fieldPhone => 'رقم الهاتف';

  @override
  String get fieldBirthDate => 'تاريخ الميلاد';

  @override
  String get fieldCity => 'مكان الإقامة';

  @override
  String fieldGenderDerived(String gender) {
    return 'الجنس: $gender';
  }

  @override
  String get genderPending => 'يُحدَّد من الرقم الوطني';

  @override
  String get fieldOtp => 'رمز التحقق';

  @override
  String get dateHint => '25/11/2026';

  @override
  String get showPassword => 'إظهار كلمة المرور';

  @override
  String get hidePassword => 'إخفاء كلمة المرور';

  @override
  String get pickDate => 'اختيار التاريخ';

  @override
  String get genderMale => 'ذكر';

  @override
  String get genderFemale => 'أنثى';

  @override
  String get genderLabel => 'الجنس';

  @override
  String get requestDate => 'تاريخ الطلب';

  @override
  String get loginButton => 'تسجيل الدخول';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get createAccount => 'إنشاء حساب';

  @override
  String get showLicense => 'إبراز رخصة القيادة';

  @override
  String loginInvalid(String count) {
    return 'بيانات الدخول غير صحيحة. المحاولات المتبقية: $count';
  }

  @override
  String loginLocked(String time) {
    return 'تم إيقاف الدخول مؤقتاً بسبب كثرة المحاولات. حاول بعد $time';
  }

  @override
  String get loginNeedsPhone =>
      'يوجد أكثر من حساب بهذا الاسم. أدخل رقم الهاتف للمتابعة.';

  @override
  String get loginSuspended => 'هذا الحساب موقوف. تواصل مع الإدارة.';

  @override
  String get registerTitle => 'إنشاء حساب';

  @override
  String get registerSectionName => 'الاسم الرباعي';

  @override
  String get registerSectionDetails => 'البيانات الشخصية';

  @override
  String get registerSectionPassword => 'كلمة المرور';

  @override
  String get registerSubmit => 'إرسال طلب إنشاء الحساب';

  @override
  String get registerDuplicate =>
      'يوجد حساب مسجّل بهذا الرقم الوطني أو رقم الهاتف.';

  @override
  String get pendingTitle => 'بانتظار الاعتماد';

  @override
  String get pendingBody =>
      'تم استلام طلبك وهو قيد المراجعة من الإدارة. ستصلك رسالة نصية عند اعتماد الحساب.';

  @override
  String get requestNumberLabel => 'رقم الطلب';

  @override
  String get backToLogin => 'العودة لتسجيل الدخول';

  @override
  String get rejectedTitle => 'تم رفض طلب الحساب';

  @override
  String get rejectedReasonLabel => 'سبب الرفض';

  @override
  String get contactAdmin => 'تواصل مع الإدارة';

  @override
  String get forgotTitle => 'استعادة كلمة المرور';

  @override
  String get forgotStepPhone => 'رقم الهاتف';

  @override
  String get forgotStepOtp => 'رمز التحقق';

  @override
  String get forgotStepPassword => 'كلمة مرور جديدة';

  @override
  String get forgotSendCode => 'إرسال الرمز';

  @override
  String forgotCodeSent(String phone) {
    return 'أرسلنا رمز التحقق إلى $phone';
  }

  @override
  String resendIn(String seconds) {
    return 'إعادة الإرسال بعد $seconds ثانية';
  }

  @override
  String get resendCode => 'إعادة إرسال الرمز';

  @override
  String get codeResent => 'تم إرسال رمز جديد.';

  @override
  String get forgotVerify => 'تحقق';

  @override
  String get forgotWrongCode => 'رمز التحقق غير صحيح';

  @override
  String get forgotDone =>
      'تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.';

  @override
  String get forgotUnknownPhone => 'لا يوجد حساب مسجّل بهذا الرقم';

  @override
  String get displayTitle => 'رخصة القيادة';

  @override
  String get displayEmpty =>
      'لا توجد رخصة محفوظة على هذا الجهاز. سجّل الدخول مرة واحدة لتنزيل رخصتك.';

  @override
  String get licenseHolder => 'صاحب الرخصة';

  @override
  String get licenseNo => 'رقم الرخصة';

  @override
  String get licenseCategory => 'الفئة';

  @override
  String get licenseIssueDate => 'تاريخ الإصدار';

  @override
  String get licenseExpiryDate => 'تاريخ الانتهاء';

  @override
  String get licenseCardTitle => 'رخصة قيادة رقمية';

  @override
  String licenseQrLabel(String number) {
    return 'رمز التحقق من الرخصة $number';
  }

  @override
  String licensePageIndicator(String current, String total) {
    return 'الرخصة $current من $total';
  }

  @override
  String get personalPhoto => 'الصورة الشخصية';

  @override
  String get swipeHint => 'اسحب للتبديل بين الرخص';

  @override
  String get tabHome => 'الرئيسية';

  @override
  String get tabRequests => 'طلباتي';

  @override
  String get tabViolations => 'المخالفات';

  @override
  String get tabRecords => 'رخصي وسجلاتي';

  @override
  String get tabAccount => 'حسابي';

  @override
  String get notifications => 'الإشعارات';

  @override
  String notificationsUnread(String count) {
    return 'الإشعارات، $count غير مقروءة';
  }

  @override
  String greeting(String name) {
    return 'مرحباً، $name';
  }

  @override
  String get activeRequestTitle => 'الطلب النشط';

  @override
  String get track => 'تتبع';

  @override
  String get noActiveRequest => 'لا يوجد طلب نشط حالياً.';

  @override
  String get servicesTitle => 'الخدمات';

  @override
  String get serviceNew => 'رخصة جديدة';

  @override
  String get serviceRenewal => 'تجديد رخصة';

  @override
  String get serviceConversion => 'تحويل رخصة ورقية';

  @override
  String get serviceExams => 'مواعيد الامتحانات';

  @override
  String get serviceLaws => 'قوانين المرور';

  @override
  String get serviceViolations => 'المخالفات';

  @override
  String get reportIncident => 'الإبلاغ عن حادث';

  @override
  String unpaidAlert(String amount) {
    return 'لديك مخالفات غير مدفوعة بإجمالي $amount';
  }

  @override
  String get viewViolations => 'عرض المخالفات';

  @override
  String requestProgress(String current, String total) {
    return 'المرحلة $current من $total';
  }

  @override
  String get typeNew => 'إصدار رخصة جديدة';

  @override
  String get typeRenewal => 'تجديد رخصة';

  @override
  String get typeConversion => 'تحويل رخصة ورقية إلى رقمية';

  @override
  String get categoryA => 'A — مركبة خاصة';

  @override
  String get categoryB => 'B — نقل خفيف';

  @override
  String get statusUnderReview => 'قيد المراجعة';

  @override
  String get statusRejected => 'مرفوض';

  @override
  String get statusEyeScheduled => 'موعد امتحان النظر محدد';

  @override
  String get statusEyeFailed => 'راسب في امتحان النظر';

  @override
  String get statusDrivingScheduled => 'موعد امتحان القيادة محدد';

  @override
  String get statusDrivingFailed => 'راسب في امتحان القيادة';

  @override
  String get statusAwaitingIssuance => 'بانتظار الإصدار';

  @override
  String get statusIssued => 'مصدرة';

  @override
  String get statusActivated => 'مفعّلة';

  @override
  String get fileIdOrPassport => 'جواز السفر أو البطاقة الشخصية';

  @override
  String get fileBirthCert => 'شهادة الميلاد';

  @override
  String get fileResidenceCert => 'شهادة الإقامة';

  @override
  String get filePersonalPhoto => 'صورة شخصية';

  @override
  String get fileCriminalCert => 'شهادة الحالة الجنائية';

  @override
  String get filePaperLicense => 'صورة الرخصة الورقية';

  @override
  String get examEye => 'امتحان النظر';

  @override
  String get examDriving => 'امتحان القيادة';

  @override
  String get resultPass => 'ناجح';

  @override
  String get resultFail => 'راسب';

  @override
  String get resultAbsent => 'غائب';

  @override
  String get docActive => 'سارية';

  @override
  String get docExpired => 'منتهية';

  @override
  String get docReplaced => 'مستبدلة';

  @override
  String get docSuspended => 'موقوفة';

  @override
  String get violationUnpaid => 'غير مدفوعة';

  @override
  String get violationPaid => 'مدفوعة';

  @override
  String get accountPending => 'بانتظار الاعتماد';

  @override
  String get accountActive => 'معتمد';

  @override
  String get accountRejected => 'مرفوض';

  @override
  String get accountSuspended => 'موقوف';

  @override
  String get incidentNew => 'جديد';

  @override
  String get incidentInProgress => 'قيد المعالجة';

  @override
  String get incidentClosed => 'مغلق';

  @override
  String get wizardTitle => 'طلب رخصة';

  @override
  String get wizardStepType => 'النوع والفئة';

  @override
  String get wizardStepPersonal => 'البيانات الشخصية';

  @override
  String get wizardStepDocuments => 'المستندات';

  @override
  String get wizardStepReview => 'المراجعة';

  @override
  String get requestTypeLabel => 'نوع الطلب';

  @override
  String get categoryLabel => 'الفئة';

  @override
  String get renewLicenseLabel => 'الرخصة المراد تجديدها';

  @override
  String categoryAgeReason(String age) {
    return 'يجب أن يكون عمرك $age سنة على الأقل لهذه الفئة';
  }

  @override
  String get categoryHasOpenRequest => 'لديك طلب قائم لهذه الفئة';

  @override
  String get categoryHasLicense =>
      'لديك رخصة من هذه الفئة؛ اختر «تجديد رخصة» عند الحاجة';

  @override
  String get categoryNoLicense => 'لا تملك رخصة من هذه الفئة لتجديدها';

  @override
  String get selectCategoryError => 'اختر فئة متاحة';

  @override
  String get personalReadOnlyNote =>
      'البيانات التالية من حسابك ولا يمكن تعديلها هنا.';

  @override
  String get passportNameTitle => 'الاسم الرباعي كما في جواز السفر';

  @override
  String get contactPhone => 'رقم الهاتف للتواصل';

  @override
  String get docsHint =>
      'ارفع كل مستند على حدة: صورة أو ملف مستند بحجم لا يتجاوز 5 ميغابايت.';

  @override
  String get docIssueDate => 'تاريخ الصدور';

  @override
  String get docCertNumber => 'رقم الشهادة';

  @override
  String get birthCertExpired => 'شهادة الميلاد صادرة منذ أكثر من سنة';

  @override
  String get criminalCertExpired =>
      'شهادة الحالة الجنائية صادرة منذ أكثر من 6 أشهر';

  @override
  String get docMissing => 'يجب رفع هذا المستند';

  @override
  String get uploadEmpty => 'اضغط لاختيار ملف أو التقاط صورة';

  @override
  String get uploadChoose => 'اختيار ملف';

  @override
  String uploading(String percent) {
    return 'جارٍ الرفع $percent%';
  }

  @override
  String get uploaded => 'تم الرفع';

  @override
  String get uploadRejected => 'مرفوض';

  @override
  String get uploadFailed => 'فشل الرفع';

  @override
  String get uploadReplace => 'استبدال';

  @override
  String get uploadTooLarge => 'حجم الملف أكبر من 5 ميغابايت';

  @override
  String get uploadBadType => 'صيغة الملف غير مدعومة';

  @override
  String uploadPreview(String name) {
    return 'معاينة $name';
  }

  @override
  String get reviewTitle => 'راجع بياناتك قبل الإرسال';

  @override
  String get submitRequest => 'إرسال الطلب';

  @override
  String get requestSubmittedTitle => 'تم إرسال طلبك';

  @override
  String get requestSubmittedBody =>
      'سيُراجع طلبك من الإدارة وتصلك رسالة نصية بالنتيجة.';

  @override
  String get trackRequest => 'تتبع الطلب';

  @override
  String get backHome => 'العودة للرئيسية';

  @override
  String get resubmitTitle => 'تصحيح وإعادة الإرسال';

  @override
  String documentsCount(String count) {
    return '$count مستندات مرفوعة';
  }

  @override
  String get conversionTitle => 'تحويل رخصة ورقية';

  @override
  String get convStepData => 'بيانات الرخصة';

  @override
  String get convStepPhoto => 'صورة الرخصة';

  @override
  String get convStepReview => 'المراجعة';

  @override
  String get paperLicenseNumber => 'رقم الرخصة الورقية';

  @override
  String get photoGuideTitle => 'إرشادات التصوير';

  @override
  String get photoGuide1 => 'صوّر الرخصة في إضاءة جيدة';

  @override
  String get photoGuide2 => 'تجنّب الانعكاس والظلال على الرخصة';

  @override
  String get photoGuide3 => 'تأكد من ظهور كل البيانات بوضوح';

  @override
  String get paperPhotoRequired => 'صورة الرخصة الورقية إلزامية';

  @override
  String get filterAll => 'الكل';

  @override
  String get filterUnderReview => 'قيد المراجعة';

  @override
  String get filterAccepted => 'مقبولة';

  @override
  String get filterRejected => 'مرفوضة';

  @override
  String get filterIssued => 'مصدرة';

  @override
  String get requestsEmpty => 'لا توجد طلبات في هذا التصنيف.';

  @override
  String requestNoValue(String number) {
    return 'طلب رقم $number';
  }

  @override
  String get trackingTitle => 'تتبع الطلب';

  @override
  String get rejectionCardTitle => 'سبب الرفض';

  @override
  String get fixAndResubmit => 'تصحيح وإعادة الإرسال';

  @override
  String issueOn(String date) {
    return 'ستصدر رخصتك بتاريخ $date';
  }

  @override
  String countdown(String days, String hours) {
    return 'متبقٍ $days يوم و$hours ساعة';
  }

  @override
  String get examsTitle => 'مواعيد الامتحانات';

  @override
  String get examNotSet => 'لم يُحدد بعد';

  @override
  String get examScheduled => 'محدد';

  @override
  String examScheduledAt(String date, String time) {
    return '$date الساعة $time';
  }

  @override
  String examCenter(String center) {
    return 'المركز: $center';
  }

  @override
  String examCountdown(String days, String hours) {
    return 'بعد $days يوم و$hours ساعة';
  }

  @override
  String get examToday => 'اليوم';

  @override
  String examFailedNote(String days) {
    return 'يمكن تحديد موعد إعادة بعد $days أيام من الإدارة.';
  }

  @override
  String examAbsentNote(String days) {
    return 'سُجّل غيابك عن الامتحان. يمكن تحديد موعد جديد بعد $days أيام من الإدارة.';
  }

  @override
  String get drivingAutoNote =>
      'يُحدَّد موعد امتحان القيادة تلقائياً بعد النجاح في امتحان النظر.';

  @override
  String get examsNoRequest => 'لا يوجد طلب رخصة جديدة يتطلب امتحانات حالياً.';

  @override
  String examsForRequest(String number, String category) {
    return 'الطلب رقم $number — $category';
  }

  @override
  String get violationsTitle => 'المخالفات';

  @override
  String get totalDue => 'إجمالي المستحق';

  @override
  String get violationsEmpty => 'لا توجد مخالفات مسجلة عليك.';

  @override
  String get violationDetails => 'تفاصيل المخالفة';

  @override
  String get violationNo => 'رقم المخالفة';

  @override
  String get violationType => 'نوع المخالفة';

  @override
  String get lawArticle => 'المادة القانونية';

  @override
  String articleLabel(String number) {
    return 'المادة $number';
  }

  @override
  String get dateTime => 'التاريخ والوقت';

  @override
  String get location => 'الموقع';

  @override
  String get amount => 'المبلغ';

  @override
  String get payNow => 'دفع المخالفة';

  @override
  String get paymentSummary => 'ملخص الدفع';

  @override
  String get paymentConfirmTitle => 'تأكيد الدفع';

  @override
  String paymentConfirmBody(String amount, String number) {
    return 'سيتم خصم $amount لسداد المخالفة رقم $number.';
  }

  @override
  String get paymentSuccess => 'تم الدفع بنجاح';

  @override
  String get receiptNo => 'رقم الإيصال';

  @override
  String get paymentFailed => 'تعذّر إتمام الدفع';

  @override
  String get paymentNoCharge => 'لم يتم خصم أي مبلغ.';

  @override
  String get goToPayment => 'متابعة إلى الدفع';

  @override
  String get incidentTitle => 'الإبلاغ عن حادث';

  @override
  String get incStepLocation => 'الموقع';

  @override
  String get incStepDetails => 'التفاصيل';

  @override
  String get incStepReview => 'المراجعة';

  @override
  String get mapHint => 'اسحب الدبوس إلى موقع الحادث';

  @override
  String get myLocation => 'موقعي الحالي';

  @override
  String get locationPin => 'موقع الحادث، اسحب لتغييره';

  @override
  String get incidentDescription => 'وصف الحادث';

  @override
  String get hasInjuries => 'يوجد مصابون';

  @override
  String get attachPhotos => 'إرفاق صور (حتى 5)';

  @override
  String get addPhoto => 'إضافة صورة';

  @override
  String removePhoto(String index) {
    return 'حذف الصورة $index';
  }

  @override
  String get emergencyBanner =>
      'إذا كان هناك خطر على الحياة اتصل بالطوارئ فوراً.';

  @override
  String callEmergency(String number) {
    return 'اتصال بالطوارئ $number';
  }

  @override
  String get sendReport => 'إرسال البلاغ';

  @override
  String get incidentSentTitle => 'تم إرسال البلاغ';

  @override
  String get incidentNo => 'رقم البلاغ';

  @override
  String get coordinates => 'الإحداثيات';

  @override
  String photosCount(String count) {
    return 'عدد الصور: $count';
  }

  @override
  String get incidentSentBody => 'تم تحويل بلاغك إلى أقرب وحدة مرور.';

  @override
  String get recordsLicenses => 'رخصي';

  @override
  String get recordsExams => 'نتائج الامتحانات';

  @override
  String get recordsReceipts => 'إيصالات السداد';

  @override
  String get recordsNoLicenses => 'لا توجد رخص صادرة بعد.';

  @override
  String get recordsNoExams => 'لا توجد نتائج امتحانات.';

  @override
  String get recordsNoReceipts => 'لا توجد إيصالات سداد.';

  @override
  String get lawsTitle => 'قوانين المرور';

  @override
  String get lawsSearch => 'ابحث برقم المادة أو نصها';

  @override
  String get lawsEmpty => 'لا توجد مواد مطابقة.';

  @override
  String get fine => 'قيمة الغرامة';

  @override
  String get articleText => 'نص المادة';

  @override
  String get topicSpeed => 'السرعة';

  @override
  String get topicSignals => 'الإشارات والأولوية';

  @override
  String get topicDocuments => 'الوثائق والتراخيص';

  @override
  String get topicSafety => 'السلامة';

  @override
  String get topicParking => 'الوقوف والانتظار';

  @override
  String get topicLoad => 'الحمولة';

  @override
  String get notificationsEmpty => 'لا توجد إشعارات.';

  @override
  String get unreadLabel => 'غير مقروء';

  @override
  String get accountTitle => 'حسابي';

  @override
  String get personalData => 'البيانات الشخصية';

  @override
  String get changePassword => 'تغيير كلمة المرور';

  @override
  String get notificationSettings => 'إعدادات الإشعارات';

  @override
  String get logout => 'تسجيل الخروج';

  @override
  String get logoutConfirm =>
      'هل تريد تسجيل الخروج؟ ستبقى رخصك المحفوظة متاحة للإبراز.';

  @override
  String get passwordChanged => 'تم تغيير كلمة المرور.';

  @override
  String get wrongCurrentPassword => 'كلمة المرور الحالية غير صحيحة';

  @override
  String get prefRequests => 'تحديثات الطلبات';

  @override
  String get prefExams => 'تذكير مواعيد الامتحانات';

  @override
  String get prefViolations => 'المخالفات الجديدة';

  @override
  String get prefsSaved => 'تم حفظ الإعدادات.';

  @override
  String get accountStatusLabel => 'حالة الحساب';

  @override
  String get devTitle => 'وضع التطوير';

  @override
  String get devNormal => 'طبيعي';

  @override
  String get devFail => 'فرض فشل الطلبات';

  @override
  String get devOffline => 'محاكاة انقطاع الاتصال';

  @override
  String get devApprove => 'اعتماد الحسابات المعلّقة (وهمي)';

  @override
  String get devAdvance => 'تقدّم الطلب النشط خطوة (وهمي)';

  @override
  String get devDone => 'تم التنفيذ';

  @override
  String get policeAppTitle => 'تطبيق رجل المرور';

  @override
  String get fieldEmployeeNo => 'الرقم الوظيفي';

  @override
  String get policeLoginInvalid => 'الرقم الوظيفي أو كلمة المرور غير صحيحة';

  @override
  String get quickLookup => 'الاستعلام السريع';

  @override
  String get scanLicense => 'مسح رمز الرخصة';

  @override
  String get lookupField => 'رقم الرخصة أو الرقم الوطني';

  @override
  String get lookupAction => 'استعلام';

  @override
  String get lookupEmptyQuery => 'أدخل رقم الرخصة أو الرقم الوطني';

  @override
  String get cardRecordViolation => 'تسجيل مخالفة';

  @override
  String get cardIncoming => 'البلاغات الواردة';

  @override
  String newCountLabel(String count) {
    return '$count جديد';
  }

  @override
  String get todaySummary => 'ملخص اليوم';

  @override
  String get summaryViolations => 'المخالفات المسجلة';

  @override
  String get summaryIncidents => 'البلاغات المعالجة';

  @override
  String get scanTitle => 'مسح رمز الرخصة';

  @override
  String get scanGuide => 'ضع رمز QR الخاص بالرخصة داخل الإطار';

  @override
  String get torchOn => 'تشغيل الإضاءة';

  @override
  String get torchOff => 'إطفاء الإضاءة';

  @override
  String get manualEntry => 'إدخال يدوي';

  @override
  String get simulateValid => 'محاكاة مسح ناجح (وضع وهمي)';

  @override
  String get simulateForged => 'محاكاة مسح فاشل (وضع وهمي)';

  @override
  String get cameraUnavailable =>
      'تعذّر تشغيل الكاميرا. استخدم الإدخال اليدوي.';

  @override
  String get lookupTitle => 'نتيجة الاستعلام';

  @override
  String get resultValid => 'رخصة سارية';

  @override
  String get resultExpired => 'رخصة منتهية';

  @override
  String get resultSuspended => 'رخصة موقوفة';

  @override
  String get resultReplaced => 'رخصة مستبدلة';

  @override
  String get resultNotFound => 'غير موجودة';

  @override
  String get resultInvalid => 'رمز غير صالح أو مزوّر';

  @override
  String get resultNotFoundHint => 'لا توجد رخصة بهذا الرقم أو الرمز.';

  @override
  String get resultInvalidHint =>
      'لم يتم التحقق من توقيع الرمز، وقد تكون الوثيقة مزوّرة.';

  @override
  String get unpaidCount => 'المخالفات غير المدفوعة';

  @override
  String get newLookup => 'استعلام جديد';

  @override
  String get vStepHolder => 'المخالف والمخالفة';

  @override
  String get vStepNotes => 'الملاحظات';

  @override
  String get vStepReview => 'المراجعة';

  @override
  String get holderSection => 'صاحب الوثيقة';

  @override
  String get holderNotSelected =>
      'ابحث عن صاحب الوثيقة برقم الرخصة أو الرقم الوطني.';

  @override
  String get changeHolder => 'تغيير';

  @override
  String get plateNo => 'رقم اللوحة';

  @override
  String get violationTypeLabel => 'نوع المخالفة';

  @override
  String get searchViolationType => 'ابحث برقم المادة أو وصف المخالفة';

  @override
  String get fineReadOnly => 'قيمة الغرامة (من المادة القانونية)';

  @override
  String get locationAuto => 'الموقع (يُلتقط آلياً)';

  @override
  String get locating => 'جارٍ تحديد الموقع…';

  @override
  String get locationUnavailable => 'تعذّر تحديد الموقع. أعد المحاولة.';

  @override
  String get officerNotes => 'ملاحظات رجل المرور';

  @override
  String get confirmRecordTitle => 'تأكيد تسجيل المخالفة';

  @override
  String confirmRecordBody(String type, String amount, String name) {
    return 'سيتم تسجيل مخالفة «$type» بقيمة $amount على $name.';
  }

  @override
  String get recordSubmit => 'تسجيل المخالفة';

  @override
  String get violationRecordedTitle => 'تم تسجيل المخالفة';

  @override
  String get selectHolderError => 'اختر صاحب الوثيقة أولاً';

  @override
  String get selectTypeError => 'اختر نوع المخالفة';

  @override
  String get incomingTitle => 'البلاغات الواردة';

  @override
  String get incomingEmpty => 'لا توجد بلاغات في هذا التصنيف.';

  @override
  String get incidentTypeAccident => 'حادث مروري';

  @override
  String distanceFromUnit(String km) {
    return 'يبعد $km كم';
  }

  @override
  String minutesAgo(String minutes) {
    return 'منذ $minutes دقيقة';
  }

  @override
  String hoursAgo(String hours) {
    return 'منذ $hours ساعة';
  }

  @override
  String get injuriesBadge => 'مصابون';

  @override
  String get incidentDetailsTitle => 'تفاصيل البلاغ';

  @override
  String get reporter => 'مقدّم البلاغ';

  @override
  String get assignedUnit => 'الوحدة المكلفة';

  @override
  String get notAssigned => 'لم تُسند بعد';

  @override
  String get startProcessing => 'بدء المعالجة';

  @override
  String get closeIncident => 'إغلاق البلاغ';

  @override
  String get closeNote => 'ملاحظة الإغلاق';

  @override
  String get closeNoteRequired => 'ملاحظة الإغلاق إلزامية';

  @override
  String get openInMaps => 'فتح في الخرائط';

  @override
  String get incidentStarted => 'بدأت معالجة البلاغ.';

  @override
  String get incidentClosedToast => 'تم إغلاق البلاغ.';

  @override
  String photoN(String index) {
    return 'الصورة $index';
  }

  @override
  String get distanceLabel => 'المسافة';

  @override
  String get photosTitle => 'الصور';

  @override
  String get employeeNo => 'الرقم الوظيفي';

  @override
  String get unit => 'الوحدة';

  @override
  String get logoutConfirmPolice => 'هل تريد تسجيل الخروج من التطبيق؟';

  @override
  String get officerName => 'الاسم';

  @override
  String get outsideServiceArea =>
      'الموقع خارج نطاق الخدمة. المنظومة تغطي مدينة طرابلس فقط.';

  @override
  String loginSuspendedReason(String reason) {
    return 'هذا الحساب موقوف. السبب: $reason';
  }

  @override
  String get postponeExam => 'تأجيل الموعد';

  @override
  String get postponeConfirmTitle => 'تأجيل موعد الامتحان';

  @override
  String get postponeConfirmBody =>
      'سيُلغى موعدك الحالي ويُتاح مقعدك لغيرك، ثم تحدد الإدارة موعداً جديداً وتُشعرك به. يمكنك التأجيل مرتين كحد أقصى، وقبل الموعد بـ24 ساعة على الأقل.';

  @override
  String get examPostponedToast =>
      'تم إلغاء الموعد. ستحدد الإدارة موعداً جديداً.';

  @override
  String get awaitingNewExamDate => 'بانتظار تحديد موعد جديد من الإدارة';

  @override
  String get currentAppointment => 'موعدك الحالي';

  @override
  String get cannotPostpone =>
      'لا يمكن التأجيل الآن: إما أن الموعد بعد أقل من 24 ساعة، أو استُنفد عدد مرات التأجيل.';

  @override
  String get changePhone => 'تغيير رقم الهاتف';

  @override
  String get fieldNewPhone => 'رقم الهاتف الجديد';

  @override
  String get sendCode => 'إرسال الرمز';

  @override
  String codeSentTo(String phone) {
    return 'أُرسل رمز التحقق إلى $phone';
  }

  @override
  String get phoneChanged => 'تم تغيير رقم الهاتف.';

  @override
  String get phoneTaken => 'هذا الرقم مسجّل لحساب آخر.';

  @override
  String get correctionTitle => 'طلب تصحيح البيانات';

  @override
  String get correctionHint =>
      'الاسم والرقم الوطني وتاريخ الميلاد اعتُمدت من الإدارة عند فتح الحساب، فلا تُعدَّل إلا بعد مراجعة طلبك.';

  @override
  String get correctionReason => 'سبب التصحيح';

  @override
  String get submitCorrection => 'إرسال الطلب';

  @override
  String get correctionSent => 'أُرسل طلبك وسيراجعه موظف الحسابات.';

  @override
  String get correctionNothingChanged => 'لم تغيّر أي بيانات.';

  @override
  String get correctionAlreadyPending => 'لديك طلب تصحيح قيد المراجعة.';

  @override
  String get myCorrections => 'طلباتي السابقة';

  @override
  String get correctionPending => 'قيد المراجعة';

  @override
  String get correctionApproved => 'معتمد';

  @override
  String get correctionRejected => 'مرفوض';

  @override
  String correctionRequested(String changes) {
    return 'المطلوب: $changes';
  }
}
