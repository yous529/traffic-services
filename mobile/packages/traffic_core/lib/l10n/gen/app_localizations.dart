import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'gen/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('ar')];

  /// No description provided for @appStateLine.
  ///
  /// In ar, this message translates to:
  /// **'دولة ليبيا • الخدمات المرورية الرقمية'**
  String get appStateLine;

  /// No description provided for @citizenAppTitle.
  ///
  /// In ar, this message translates to:
  /// **'تطبيق المواطن'**
  String get citizenAppTitle;

  /// No description provided for @logoLabel.
  ///
  /// In ar, this message translates to:
  /// **'شعار الخدمات المرورية'**
  String get logoLabel;

  /// No description provided for @currency.
  ///
  /// In ar, this message translates to:
  /// **'{amount} د.ل'**
  String currency(String amount);

  /// No description provided for @am.
  ///
  /// In ar, this message translates to:
  /// **'ص'**
  String get am;

  /// No description provided for @pm.
  ///
  /// In ar, this message translates to:
  /// **'م'**
  String get pm;

  /// No description provided for @commonRetry.
  ///
  /// In ar, this message translates to:
  /// **'إعادة المحاولة'**
  String get commonRetry;

  /// No description provided for @commonCancel.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء'**
  String get commonCancel;

  /// No description provided for @commonConfirm.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد'**
  String get commonConfirm;

  /// No description provided for @commonNext.
  ///
  /// In ar, this message translates to:
  /// **'التالي'**
  String get commonNext;

  /// No description provided for @commonBack.
  ///
  /// In ar, this message translates to:
  /// **'رجوع'**
  String get commonBack;

  /// No description provided for @commonSave.
  ///
  /// In ar, this message translates to:
  /// **'حفظ'**
  String get commonSave;

  /// No description provided for @commonClose.
  ///
  /// In ar, this message translates to:
  /// **'إغلاق'**
  String get commonClose;

  /// No description provided for @commonDone.
  ///
  /// In ar, this message translates to:
  /// **'تم'**
  String get commonDone;

  /// No description provided for @commonLoading.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ التحميل'**
  String get commonLoading;

  /// No description provided for @commonOptional.
  ///
  /// In ar, this message translates to:
  /// **'اختياري'**
  String get commonOptional;

  /// No description provided for @commonEdit.
  ///
  /// In ar, this message translates to:
  /// **'تعديل'**
  String get commonEdit;

  /// No description provided for @commonNone.
  ///
  /// In ar, this message translates to:
  /// **'—'**
  String get commonNone;

  /// No description provided for @commonYes.
  ///
  /// In ar, this message translates to:
  /// **'نعم'**
  String get commonYes;

  /// No description provided for @commonNo.
  ///
  /// In ar, this message translates to:
  /// **'لا'**
  String get commonNo;

  /// No description provided for @stepOf.
  ///
  /// In ar, this message translates to:
  /// **'الخطوة {current} من {total}'**
  String stepOf(String current, String total);

  /// No description provided for @stepDone.
  ///
  /// In ar, this message translates to:
  /// **'مكتملة'**
  String get stepDone;

  /// No description provided for @stepCurrent.
  ///
  /// In ar, this message translates to:
  /// **'الحالية'**
  String get stepCurrent;

  /// No description provided for @stepUpcoming.
  ///
  /// In ar, this message translates to:
  /// **'قادمة'**
  String get stepUpcoming;

  /// No description provided for @systemEmptyTitle.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد بيانات'**
  String get systemEmptyTitle;

  /// No description provided for @systemEmptyBody.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد عناصر لعرضها حالياً.'**
  String get systemEmptyBody;

  /// No description provided for @systemErrorTitle.
  ///
  /// In ar, this message translates to:
  /// **'حدث خطأ غير متوقع'**
  String get systemErrorTitle;

  /// No description provided for @systemErrorBody.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر إكمال العملية. حاول مرة أخرى.'**
  String get systemErrorBody;

  /// No description provided for @systemOfflineTitle.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر الاتصال'**
  String get systemOfflineTitle;

  /// No description provided for @systemOfflineBody.
  ///
  /// In ar, this message translates to:
  /// **'تحقق من اتصالك بالإنترنت ثم أعد المحاولة.'**
  String get systemOfflineBody;

  /// No description provided for @actionFailed.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تنفيذ العملية. حاول مرة أخرى.'**
  String get actionFailed;

  /// No description provided for @toastSuccess.
  ///
  /// In ar, this message translates to:
  /// **'نجاح'**
  String get toastSuccess;

  /// No description provided for @toastWarning.
  ///
  /// In ar, this message translates to:
  /// **'تنبيه'**
  String get toastWarning;

  /// No description provided for @toastError.
  ///
  /// In ar, this message translates to:
  /// **'خطأ'**
  String get toastError;

  /// No description provided for @vRequired.
  ///
  /// In ar, this message translates to:
  /// **'هذا الحقل مطلوب'**
  String get vRequired;

  /// No description provided for @vNationalId.
  ///
  /// In ar, this message translates to:
  /// **'الرقم الوطني 12 رقماً ويبدأ بـ 1 أو 2'**
  String get vNationalId;

  /// No description provided for @vPhone.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف 10 أرقام ويبدأ بـ 09'**
  String get vPhone;

  /// No description provided for @vPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور 8 أحرف على الأقل وتحتوي حرفاً ورقماً'**
  String get vPassword;

  /// No description provided for @vPasswordMatch.
  ///
  /// In ar, this message translates to:
  /// **'كلمتا المرور غير متطابقتين'**
  String get vPasswordMatch;

  /// No description provided for @vOtp.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق 6 أرقام'**
  String get vOtp;

  /// No description provided for @vDate.
  ///
  /// In ar, this message translates to:
  /// **'اختر التاريخ'**
  String get vDate;

  /// No description provided for @vFutureDate.
  ///
  /// In ar, this message translates to:
  /// **'لا يمكن أن يكون التاريخ في المستقبل'**
  String get vFutureDate;

  /// No description provided for @vDescriptionShort.
  ///
  /// In ar, this message translates to:
  /// **'اكتب وصفاً لا يقل عن 10 أحرف'**
  String get vDescriptionShort;

  /// No description provided for @fieldNameOrPhone.
  ///
  /// In ar, this message translates to:
  /// **'الاسم الرباعي أو رقم الهاتف'**
  String get fieldNameOrPhone;

  /// No description provided for @fieldPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور'**
  String get fieldPassword;

  /// No description provided for @fieldPasswordConfirm.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد كلمة المرور'**
  String get fieldPasswordConfirm;

  /// No description provided for @fieldNewPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور الجديدة'**
  String get fieldNewPassword;

  /// No description provided for @fieldCurrentPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور الحالية'**
  String get fieldCurrentPassword;

  /// No description provided for @fieldFirstName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم'**
  String get fieldFirstName;

  /// No description provided for @fieldFatherName.
  ///
  /// In ar, this message translates to:
  /// **'اسم الأب'**
  String get fieldFatherName;

  /// No description provided for @fieldGrandfatherName.
  ///
  /// In ar, this message translates to:
  /// **'اسم الجد'**
  String get fieldGrandfatherName;

  /// No description provided for @fieldFamilyName.
  ///
  /// In ar, this message translates to:
  /// **'اللقب'**
  String get fieldFamilyName;

  /// No description provided for @fieldNationalId.
  ///
  /// In ar, this message translates to:
  /// **'الرقم الوطني'**
  String get fieldNationalId;

  /// No description provided for @fieldPhone.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف'**
  String get fieldPhone;

  /// No description provided for @fieldBirthDate.
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الميلاد'**
  String get fieldBirthDate;

  /// No description provided for @fieldCity.
  ///
  /// In ar, this message translates to:
  /// **'مكان الإقامة'**
  String get fieldCity;

  /// No description provided for @fieldGenderDerived.
  ///
  /// In ar, this message translates to:
  /// **'الجنس: {gender}'**
  String fieldGenderDerived(String gender);

  /// No description provided for @genderPending.
  ///
  /// In ar, this message translates to:
  /// **'يُحدَّد من الرقم الوطني'**
  String get genderPending;

  /// No description provided for @fieldOtp.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق'**
  String get fieldOtp;

  /// No description provided for @dateHint.
  ///
  /// In ar, this message translates to:
  /// **'25/11/2026'**
  String get dateHint;

  /// No description provided for @showPassword.
  ///
  /// In ar, this message translates to:
  /// **'إظهار كلمة المرور'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In ar, this message translates to:
  /// **'إخفاء كلمة المرور'**
  String get hidePassword;

  /// No description provided for @pickDate.
  ///
  /// In ar, this message translates to:
  /// **'اختيار التاريخ'**
  String get pickDate;

  /// No description provided for @genderMale.
  ///
  /// In ar, this message translates to:
  /// **'ذكر'**
  String get genderMale;

  /// No description provided for @genderFemale.
  ///
  /// In ar, this message translates to:
  /// **'أنثى'**
  String get genderFemale;

  /// No description provided for @genderLabel.
  ///
  /// In ar, this message translates to:
  /// **'الجنس'**
  String get genderLabel;

  /// No description provided for @requestDate.
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الطلب'**
  String get requestDate;

  /// No description provided for @loginButton.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول'**
  String get loginButton;

  /// No description provided for @forgotPassword.
  ///
  /// In ar, this message translates to:
  /// **'نسيت كلمة المرور؟'**
  String get forgotPassword;

  /// No description provided for @createAccount.
  ///
  /// In ar, this message translates to:
  /// **'إنشاء حساب'**
  String get createAccount;

  /// No description provided for @showLicense.
  ///
  /// In ar, this message translates to:
  /// **'إبراز رخصة القيادة'**
  String get showLicense;

  /// No description provided for @loginInvalid.
  ///
  /// In ar, this message translates to:
  /// **'بيانات الدخول غير صحيحة. المحاولات المتبقية: {count}'**
  String loginInvalid(String count);

  /// No description provided for @loginLocked.
  ///
  /// In ar, this message translates to:
  /// **'تم إيقاف الدخول مؤقتاً بسبب كثرة المحاولات. حاول بعد {time}'**
  String loginLocked(String time);

  /// No description provided for @loginNeedsPhone.
  ///
  /// In ar, this message translates to:
  /// **'يوجد أكثر من حساب بهذا الاسم. أدخل رقم الهاتف للمتابعة.'**
  String get loginNeedsPhone;

  /// No description provided for @loginSuspended.
  ///
  /// In ar, this message translates to:
  /// **'هذا الحساب موقوف. تواصل مع الإدارة.'**
  String get loginSuspended;

  /// No description provided for @registerTitle.
  ///
  /// In ar, this message translates to:
  /// **'إنشاء حساب'**
  String get registerTitle;

  /// No description provided for @registerSectionName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم الرباعي'**
  String get registerSectionName;

  /// No description provided for @registerSectionDetails.
  ///
  /// In ar, this message translates to:
  /// **'البيانات الشخصية'**
  String get registerSectionDetails;

  /// No description provided for @registerSectionPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور'**
  String get registerSectionPassword;

  /// No description provided for @registerSubmit.
  ///
  /// In ar, this message translates to:
  /// **'إرسال طلب إنشاء الحساب'**
  String get registerSubmit;

  /// No description provided for @registerDuplicate.
  ///
  /// In ar, this message translates to:
  /// **'يوجد حساب مسجّل بهذا الرقم الوطني أو رقم الهاتف.'**
  String get registerDuplicate;

  /// No description provided for @pendingTitle.
  ///
  /// In ar, this message translates to:
  /// **'بانتظار الاعتماد'**
  String get pendingTitle;

  /// No description provided for @pendingBody.
  ///
  /// In ar, this message translates to:
  /// **'تم استلام طلبك وهو قيد المراجعة من الإدارة. ستصلك رسالة نصية عند اعتماد الحساب.'**
  String get pendingBody;

  /// No description provided for @requestNumberLabel.
  ///
  /// In ar, this message translates to:
  /// **'رقم الطلب'**
  String get requestNumberLabel;

  /// No description provided for @backToLogin.
  ///
  /// In ar, this message translates to:
  /// **'العودة لتسجيل الدخول'**
  String get backToLogin;

  /// No description provided for @rejectedTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم رفض طلب الحساب'**
  String get rejectedTitle;

  /// No description provided for @rejectedReasonLabel.
  ///
  /// In ar, this message translates to:
  /// **'سبب الرفض'**
  String get rejectedReasonLabel;

  /// No description provided for @contactAdmin.
  ///
  /// In ar, this message translates to:
  /// **'تواصل مع الإدارة'**
  String get contactAdmin;

  /// No description provided for @forgotTitle.
  ///
  /// In ar, this message translates to:
  /// **'استعادة كلمة المرور'**
  String get forgotTitle;

  /// No description provided for @forgotStepPhone.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف'**
  String get forgotStepPhone;

  /// No description provided for @forgotStepOtp.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق'**
  String get forgotStepOtp;

  /// No description provided for @forgotStepPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة مرور جديدة'**
  String get forgotStepPassword;

  /// No description provided for @forgotSendCode.
  ///
  /// In ar, this message translates to:
  /// **'إرسال الرمز'**
  String get forgotSendCode;

  /// No description provided for @forgotCodeSent.
  ///
  /// In ar, this message translates to:
  /// **'أرسلنا رمز التحقق إلى {phone}'**
  String forgotCodeSent(String phone);

  /// No description provided for @resendIn.
  ///
  /// In ar, this message translates to:
  /// **'إعادة الإرسال بعد {seconds} ثانية'**
  String resendIn(String seconds);

  /// No description provided for @resendCode.
  ///
  /// In ar, this message translates to:
  /// **'إعادة إرسال الرمز'**
  String get resendCode;

  /// No description provided for @codeResent.
  ///
  /// In ar, this message translates to:
  /// **'تم إرسال رمز جديد.'**
  String get codeResent;

  /// No description provided for @forgotVerify.
  ///
  /// In ar, this message translates to:
  /// **'تحقق'**
  String get forgotVerify;

  /// No description provided for @forgotWrongCode.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق غير صحيح'**
  String get forgotWrongCode;

  /// No description provided for @forgotDone.
  ///
  /// In ar, this message translates to:
  /// **'تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.'**
  String get forgotDone;

  /// No description provided for @forgotUnknownPhone.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد حساب مسجّل بهذا الرقم'**
  String get forgotUnknownPhone;

  /// No description provided for @displayTitle.
  ///
  /// In ar, this message translates to:
  /// **'رخصة القيادة'**
  String get displayTitle;

  /// No description provided for @displayEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد رخصة محفوظة على هذا الجهاز. سجّل الدخول مرة واحدة لتنزيل رخصتك.'**
  String get displayEmpty;

  /// No description provided for @licenseHolder.
  ///
  /// In ar, this message translates to:
  /// **'صاحب الرخصة'**
  String get licenseHolder;

  /// No description provided for @licenseNo.
  ///
  /// In ar, this message translates to:
  /// **'رقم الرخصة'**
  String get licenseNo;

  /// No description provided for @licenseCategory.
  ///
  /// In ar, this message translates to:
  /// **'الفئة'**
  String get licenseCategory;

  /// No description provided for @licenseIssueDate.
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الإصدار'**
  String get licenseIssueDate;

  /// No description provided for @licenseExpiryDate.
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الانتهاء'**
  String get licenseExpiryDate;

  /// No description provided for @licenseCardTitle.
  ///
  /// In ar, this message translates to:
  /// **'رخصة قيادة رقمية'**
  String get licenseCardTitle;

  /// No description provided for @licenseQrLabel.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق من الرخصة {number}'**
  String licenseQrLabel(String number);

  /// No description provided for @licensePageIndicator.
  ///
  /// In ar, this message translates to:
  /// **'الرخصة {current} من {total}'**
  String licensePageIndicator(String current, String total);

  /// No description provided for @personalPhoto.
  ///
  /// In ar, this message translates to:
  /// **'الصورة الشخصية'**
  String get personalPhoto;

  /// No description provided for @swipeHint.
  ///
  /// In ar, this message translates to:
  /// **'اسحب للتبديل بين الرخص'**
  String get swipeHint;

  /// No description provided for @tabHome.
  ///
  /// In ar, this message translates to:
  /// **'الرئيسية'**
  String get tabHome;

  /// No description provided for @tabRequests.
  ///
  /// In ar, this message translates to:
  /// **'طلباتي'**
  String get tabRequests;

  /// No description provided for @tabViolations.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات'**
  String get tabViolations;

  /// No description provided for @tabRecords.
  ///
  /// In ar, this message translates to:
  /// **'رخصي وسجلاتي'**
  String get tabRecords;

  /// No description provided for @tabAccount.
  ///
  /// In ar, this message translates to:
  /// **'حسابي'**
  String get tabAccount;

  /// No description provided for @notifications.
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات'**
  String get notifications;

  /// No description provided for @notificationsUnread.
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات، {count} غير مقروءة'**
  String notificationsUnread(String count);

  /// No description provided for @greeting.
  ///
  /// In ar, this message translates to:
  /// **'مرحباً، {name}'**
  String greeting(String name);

  /// No description provided for @activeRequestTitle.
  ///
  /// In ar, this message translates to:
  /// **'الطلب النشط'**
  String get activeRequestTitle;

  /// No description provided for @track.
  ///
  /// In ar, this message translates to:
  /// **'تتبع'**
  String get track;

  /// No description provided for @noActiveRequest.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد طلب نشط حالياً.'**
  String get noActiveRequest;

  /// No description provided for @servicesTitle.
  ///
  /// In ar, this message translates to:
  /// **'الخدمات'**
  String get servicesTitle;

  /// No description provided for @serviceNew.
  ///
  /// In ar, this message translates to:
  /// **'رخصة جديدة'**
  String get serviceNew;

  /// No description provided for @serviceRenewal.
  ///
  /// In ar, this message translates to:
  /// **'تجديد رخصة'**
  String get serviceRenewal;

  /// No description provided for @serviceConversion.
  ///
  /// In ar, this message translates to:
  /// **'تحويل رخصة ورقية'**
  String get serviceConversion;

  /// No description provided for @serviceExams.
  ///
  /// In ar, this message translates to:
  /// **'مواعيد الامتحانات'**
  String get serviceExams;

  /// No description provided for @serviceLaws.
  ///
  /// In ar, this message translates to:
  /// **'قوانين المرور'**
  String get serviceLaws;

  /// No description provided for @serviceViolations.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات'**
  String get serviceViolations;

  /// No description provided for @reportIncident.
  ///
  /// In ar, this message translates to:
  /// **'الإبلاغ عن حادث'**
  String get reportIncident;

  /// No description provided for @unpaidAlert.
  ///
  /// In ar, this message translates to:
  /// **'لديك مخالفات غير مدفوعة بإجمالي {amount}'**
  String unpaidAlert(String amount);

  /// No description provided for @viewViolations.
  ///
  /// In ar, this message translates to:
  /// **'عرض المخالفات'**
  String get viewViolations;

  /// No description provided for @requestProgress.
  ///
  /// In ar, this message translates to:
  /// **'المرحلة {current} من {total}'**
  String requestProgress(String current, String total);

  /// No description provided for @typeNew.
  ///
  /// In ar, this message translates to:
  /// **'إصدار رخصة جديدة'**
  String get typeNew;

  /// No description provided for @typeRenewal.
  ///
  /// In ar, this message translates to:
  /// **'تجديد رخصة'**
  String get typeRenewal;

  /// No description provided for @typeConversion.
  ///
  /// In ar, this message translates to:
  /// **'تحويل رخصة ورقية إلى رقمية'**
  String get typeConversion;

  /// No description provided for @categoryA.
  ///
  /// In ar, this message translates to:
  /// **'A — مركبة خاصة'**
  String get categoryA;

  /// No description provided for @categoryB.
  ///
  /// In ar, this message translates to:
  /// **'B — نقل خفيف'**
  String get categoryB;

  /// No description provided for @statusUnderReview.
  ///
  /// In ar, this message translates to:
  /// **'قيد المراجعة'**
  String get statusUnderReview;

  /// No description provided for @statusRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوض'**
  String get statusRejected;

  /// No description provided for @statusEyeScheduled.
  ///
  /// In ar, this message translates to:
  /// **'موعد امتحان النظر محدد'**
  String get statusEyeScheduled;

  /// No description provided for @statusEyeFailed.
  ///
  /// In ar, this message translates to:
  /// **'راسب في امتحان النظر'**
  String get statusEyeFailed;

  /// No description provided for @statusDrivingScheduled.
  ///
  /// In ar, this message translates to:
  /// **'موعد امتحان القيادة محدد'**
  String get statusDrivingScheduled;

  /// No description provided for @statusDrivingFailed.
  ///
  /// In ar, this message translates to:
  /// **'راسب في امتحان القيادة'**
  String get statusDrivingFailed;

  /// No description provided for @statusAwaitingIssuance.
  ///
  /// In ar, this message translates to:
  /// **'بانتظار الإصدار'**
  String get statusAwaitingIssuance;

  /// No description provided for @statusIssued.
  ///
  /// In ar, this message translates to:
  /// **'مصدرة'**
  String get statusIssued;

  /// No description provided for @statusActivated.
  ///
  /// In ar, this message translates to:
  /// **'مفعّلة'**
  String get statusActivated;

  /// No description provided for @fileIdOrPassport.
  ///
  /// In ar, this message translates to:
  /// **'جواز السفر أو البطاقة الشخصية'**
  String get fileIdOrPassport;

  /// No description provided for @fileBirthCert.
  ///
  /// In ar, this message translates to:
  /// **'شهادة الميلاد'**
  String get fileBirthCert;

  /// No description provided for @fileResidenceCert.
  ///
  /// In ar, this message translates to:
  /// **'شهادة الإقامة'**
  String get fileResidenceCert;

  /// No description provided for @filePersonalPhoto.
  ///
  /// In ar, this message translates to:
  /// **'صورة شخصية'**
  String get filePersonalPhoto;

  /// No description provided for @fileCriminalCert.
  ///
  /// In ar, this message translates to:
  /// **'شهادة الحالة الجنائية'**
  String get fileCriminalCert;

  /// No description provided for @filePaperLicense.
  ///
  /// In ar, this message translates to:
  /// **'صورة الرخصة الورقية'**
  String get filePaperLicense;

  /// No description provided for @examEye.
  ///
  /// In ar, this message translates to:
  /// **'امتحان النظر'**
  String get examEye;

  /// No description provided for @examDriving.
  ///
  /// In ar, this message translates to:
  /// **'امتحان القيادة'**
  String get examDriving;

  /// No description provided for @resultPass.
  ///
  /// In ar, this message translates to:
  /// **'ناجح'**
  String get resultPass;

  /// No description provided for @resultFail.
  ///
  /// In ar, this message translates to:
  /// **'راسب'**
  String get resultFail;

  /// No description provided for @resultAbsent.
  ///
  /// In ar, this message translates to:
  /// **'غائب'**
  String get resultAbsent;

  /// No description provided for @docActive.
  ///
  /// In ar, this message translates to:
  /// **'سارية'**
  String get docActive;

  /// No description provided for @docExpired.
  ///
  /// In ar, this message translates to:
  /// **'منتهية'**
  String get docExpired;

  /// No description provided for @docReplaced.
  ///
  /// In ar, this message translates to:
  /// **'مستبدلة'**
  String get docReplaced;

  /// No description provided for @docSuspended.
  ///
  /// In ar, this message translates to:
  /// **'موقوفة'**
  String get docSuspended;

  /// No description provided for @violationUnpaid.
  ///
  /// In ar, this message translates to:
  /// **'غير مدفوعة'**
  String get violationUnpaid;

  /// No description provided for @violationPaid.
  ///
  /// In ar, this message translates to:
  /// **'مدفوعة'**
  String get violationPaid;

  /// No description provided for @accountPending.
  ///
  /// In ar, this message translates to:
  /// **'بانتظار الاعتماد'**
  String get accountPending;

  /// No description provided for @accountActive.
  ///
  /// In ar, this message translates to:
  /// **'معتمد'**
  String get accountActive;

  /// No description provided for @accountRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوض'**
  String get accountRejected;

  /// No description provided for @accountSuspended.
  ///
  /// In ar, this message translates to:
  /// **'موقوف'**
  String get accountSuspended;

  /// No description provided for @incidentNew.
  ///
  /// In ar, this message translates to:
  /// **'جديد'**
  String get incidentNew;

  /// No description provided for @incidentInProgress.
  ///
  /// In ar, this message translates to:
  /// **'قيد المعالجة'**
  String get incidentInProgress;

  /// No description provided for @incidentClosed.
  ///
  /// In ar, this message translates to:
  /// **'مغلق'**
  String get incidentClosed;

  /// No description provided for @wizardTitle.
  ///
  /// In ar, this message translates to:
  /// **'طلب رخصة'**
  String get wizardTitle;

  /// No description provided for @wizardStepType.
  ///
  /// In ar, this message translates to:
  /// **'النوع والفئة'**
  String get wizardStepType;

  /// No description provided for @wizardStepPersonal.
  ///
  /// In ar, this message translates to:
  /// **'البيانات الشخصية'**
  String get wizardStepPersonal;

  /// No description provided for @wizardStepDocuments.
  ///
  /// In ar, this message translates to:
  /// **'المستندات'**
  String get wizardStepDocuments;

  /// No description provided for @wizardStepReview.
  ///
  /// In ar, this message translates to:
  /// **'المراجعة'**
  String get wizardStepReview;

  /// No description provided for @requestTypeLabel.
  ///
  /// In ar, this message translates to:
  /// **'نوع الطلب'**
  String get requestTypeLabel;

  /// No description provided for @categoryLabel.
  ///
  /// In ar, this message translates to:
  /// **'الفئة'**
  String get categoryLabel;

  /// No description provided for @renewLicenseLabel.
  ///
  /// In ar, this message translates to:
  /// **'الرخصة المراد تجديدها'**
  String get renewLicenseLabel;

  /// No description provided for @categoryAgeReason.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن يكون عمرك {age} سنة على الأقل لهذه الفئة'**
  String categoryAgeReason(String age);

  /// No description provided for @categoryHasOpenRequest.
  ///
  /// In ar, this message translates to:
  /// **'لديك طلب قائم لهذه الفئة'**
  String get categoryHasOpenRequest;

  /// No description provided for @categoryHasLicense.
  ///
  /// In ar, this message translates to:
  /// **'لديك رخصة من هذه الفئة؛ اختر «تجديد رخصة» عند الحاجة'**
  String get categoryHasLicense;

  /// No description provided for @categoryNoLicense.
  ///
  /// In ar, this message translates to:
  /// **'لا تملك رخصة من هذه الفئة لتجديدها'**
  String get categoryNoLicense;

  /// No description provided for @selectCategoryError.
  ///
  /// In ar, this message translates to:
  /// **'اختر فئة متاحة'**
  String get selectCategoryError;

  /// No description provided for @personalReadOnlyNote.
  ///
  /// In ar, this message translates to:
  /// **'البيانات التالية من حسابك ولا يمكن تعديلها هنا.'**
  String get personalReadOnlyNote;

  /// No description provided for @passportNameTitle.
  ///
  /// In ar, this message translates to:
  /// **'الاسم الرباعي كما في جواز السفر'**
  String get passportNameTitle;

  /// No description provided for @contactPhone.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف للتواصل'**
  String get contactPhone;

  /// No description provided for @docsHint.
  ///
  /// In ar, this message translates to:
  /// **'ارفع كل مستند على حدة: صورة أو ملف مستند بحجم لا يتجاوز 5 ميغابايت.'**
  String get docsHint;

  /// No description provided for @docIssueDate.
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الصدور'**
  String get docIssueDate;

  /// No description provided for @docCertNumber.
  ///
  /// In ar, this message translates to:
  /// **'رقم الشهادة'**
  String get docCertNumber;

  /// No description provided for @birthCertExpired.
  ///
  /// In ar, this message translates to:
  /// **'شهادة الميلاد صادرة منذ أكثر من سنة'**
  String get birthCertExpired;

  /// No description provided for @criminalCertExpired.
  ///
  /// In ar, this message translates to:
  /// **'شهادة الحالة الجنائية صادرة منذ أكثر من 6 أشهر'**
  String get criminalCertExpired;

  /// No description provided for @docMissing.
  ///
  /// In ar, this message translates to:
  /// **'يجب رفع هذا المستند'**
  String get docMissing;

  /// No description provided for @uploadEmpty.
  ///
  /// In ar, this message translates to:
  /// **'اضغط لاختيار ملف أو التقاط صورة'**
  String get uploadEmpty;

  /// No description provided for @uploadChoose.
  ///
  /// In ar, this message translates to:
  /// **'اختيار ملف'**
  String get uploadChoose;

  /// No description provided for @uploading.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ الرفع {percent}%'**
  String uploading(String percent);

  /// No description provided for @uploaded.
  ///
  /// In ar, this message translates to:
  /// **'تم الرفع'**
  String get uploaded;

  /// No description provided for @uploadRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوض'**
  String get uploadRejected;

  /// No description provided for @uploadFailed.
  ///
  /// In ar, this message translates to:
  /// **'فشل الرفع'**
  String get uploadFailed;

  /// No description provided for @uploadReplace.
  ///
  /// In ar, this message translates to:
  /// **'استبدال'**
  String get uploadReplace;

  /// No description provided for @uploadTooLarge.
  ///
  /// In ar, this message translates to:
  /// **'حجم الملف أكبر من 5 ميغابايت'**
  String get uploadTooLarge;

  /// No description provided for @uploadBadType.
  ///
  /// In ar, this message translates to:
  /// **'صيغة الملف غير مدعومة'**
  String get uploadBadType;

  /// No description provided for @uploadPreview.
  ///
  /// In ar, this message translates to:
  /// **'معاينة {name}'**
  String uploadPreview(String name);

  /// No description provided for @reviewTitle.
  ///
  /// In ar, this message translates to:
  /// **'راجع بياناتك قبل الإرسال'**
  String get reviewTitle;

  /// No description provided for @submitRequest.
  ///
  /// In ar, this message translates to:
  /// **'إرسال الطلب'**
  String get submitRequest;

  /// No description provided for @requestSubmittedTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم إرسال طلبك'**
  String get requestSubmittedTitle;

  /// No description provided for @requestSubmittedBody.
  ///
  /// In ar, this message translates to:
  /// **'سيُراجع طلبك من الإدارة وتصلك رسالة نصية بالنتيجة.'**
  String get requestSubmittedBody;

  /// No description provided for @trackRequest.
  ///
  /// In ar, this message translates to:
  /// **'تتبع الطلب'**
  String get trackRequest;

  /// No description provided for @backHome.
  ///
  /// In ar, this message translates to:
  /// **'العودة للرئيسية'**
  String get backHome;

  /// No description provided for @resubmitTitle.
  ///
  /// In ar, this message translates to:
  /// **'تصحيح وإعادة الإرسال'**
  String get resubmitTitle;

  /// No description provided for @documentsCount.
  ///
  /// In ar, this message translates to:
  /// **'{count} مستندات مرفوعة'**
  String documentsCount(String count);

  /// No description provided for @conversionTitle.
  ///
  /// In ar, this message translates to:
  /// **'تحويل رخصة ورقية'**
  String get conversionTitle;

  /// No description provided for @convStepData.
  ///
  /// In ar, this message translates to:
  /// **'بيانات الرخصة'**
  String get convStepData;

  /// No description provided for @convStepPhoto.
  ///
  /// In ar, this message translates to:
  /// **'صورة الرخصة'**
  String get convStepPhoto;

  /// No description provided for @convStepReview.
  ///
  /// In ar, this message translates to:
  /// **'المراجعة'**
  String get convStepReview;

  /// No description provided for @paperLicenseNumber.
  ///
  /// In ar, this message translates to:
  /// **'رقم الرخصة الورقية'**
  String get paperLicenseNumber;

  /// No description provided for @photoGuideTitle.
  ///
  /// In ar, this message translates to:
  /// **'إرشادات التصوير'**
  String get photoGuideTitle;

  /// No description provided for @photoGuide1.
  ///
  /// In ar, this message translates to:
  /// **'صوّر الرخصة في إضاءة جيدة'**
  String get photoGuide1;

  /// No description provided for @photoGuide2.
  ///
  /// In ar, this message translates to:
  /// **'تجنّب الانعكاس والظلال على الرخصة'**
  String get photoGuide2;

  /// No description provided for @photoGuide3.
  ///
  /// In ar, this message translates to:
  /// **'تأكد من ظهور كل البيانات بوضوح'**
  String get photoGuide3;

  /// No description provided for @paperPhotoRequired.
  ///
  /// In ar, this message translates to:
  /// **'صورة الرخصة الورقية إلزامية'**
  String get paperPhotoRequired;

  /// No description provided for @filterAll.
  ///
  /// In ar, this message translates to:
  /// **'الكل'**
  String get filterAll;

  /// No description provided for @filterUnderReview.
  ///
  /// In ar, this message translates to:
  /// **'قيد المراجعة'**
  String get filterUnderReview;

  /// No description provided for @filterAccepted.
  ///
  /// In ar, this message translates to:
  /// **'مقبولة'**
  String get filterAccepted;

  /// No description provided for @filterRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوضة'**
  String get filterRejected;

  /// No description provided for @filterIssued.
  ///
  /// In ar, this message translates to:
  /// **'مصدرة'**
  String get filterIssued;

  /// No description provided for @requestsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد طلبات في هذا التصنيف.'**
  String get requestsEmpty;

  /// No description provided for @requestNoValue.
  ///
  /// In ar, this message translates to:
  /// **'طلب رقم {number}'**
  String requestNoValue(String number);

  /// No description provided for @trackingTitle.
  ///
  /// In ar, this message translates to:
  /// **'تتبع الطلب'**
  String get trackingTitle;

  /// No description provided for @rejectionCardTitle.
  ///
  /// In ar, this message translates to:
  /// **'سبب الرفض'**
  String get rejectionCardTitle;

  /// No description provided for @fixAndResubmit.
  ///
  /// In ar, this message translates to:
  /// **'تصحيح وإعادة الإرسال'**
  String get fixAndResubmit;

  /// No description provided for @issueOn.
  ///
  /// In ar, this message translates to:
  /// **'ستصدر رخصتك بتاريخ {date}'**
  String issueOn(String date);

  /// No description provided for @countdown.
  ///
  /// In ar, this message translates to:
  /// **'متبقٍ {days} يوم و{hours} ساعة'**
  String countdown(String days, String hours);

  /// No description provided for @examsTitle.
  ///
  /// In ar, this message translates to:
  /// **'مواعيد الامتحانات'**
  String get examsTitle;

  /// No description provided for @examNotSet.
  ///
  /// In ar, this message translates to:
  /// **'لم يُحدد بعد'**
  String get examNotSet;

  /// No description provided for @examScheduled.
  ///
  /// In ar, this message translates to:
  /// **'محدد'**
  String get examScheduled;

  /// No description provided for @examScheduledAt.
  ///
  /// In ar, this message translates to:
  /// **'{date} الساعة {time}'**
  String examScheduledAt(String date, String time);

  /// No description provided for @examCenter.
  ///
  /// In ar, this message translates to:
  /// **'المركز: {center}'**
  String examCenter(String center);

  /// No description provided for @examCountdown.
  ///
  /// In ar, this message translates to:
  /// **'بعد {days} يوم و{hours} ساعة'**
  String examCountdown(String days, String hours);

  /// No description provided for @examToday.
  ///
  /// In ar, this message translates to:
  /// **'اليوم'**
  String get examToday;

  /// No description provided for @examFailedNote.
  ///
  /// In ar, this message translates to:
  /// **'يمكن تحديد موعد إعادة بعد {days} أيام من الإدارة.'**
  String examFailedNote(String days);

  /// No description provided for @examAbsentNote.
  ///
  /// In ar, this message translates to:
  /// **'سُجّل غيابك عن الامتحان. يمكن تحديد موعد جديد بعد {days} أيام من الإدارة.'**
  String examAbsentNote(String days);

  /// No description provided for @drivingAutoNote.
  ///
  /// In ar, this message translates to:
  /// **'يُحدَّد موعد امتحان القيادة تلقائياً بعد النجاح في امتحان النظر.'**
  String get drivingAutoNote;

  /// No description provided for @examsNoRequest.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد طلب رخصة جديدة يتطلب امتحانات حالياً.'**
  String get examsNoRequest;

  /// No description provided for @examsForRequest.
  ///
  /// In ar, this message translates to:
  /// **'الطلب رقم {number} — {category}'**
  String examsForRequest(String number, String category);

  /// No description provided for @violationsTitle.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات'**
  String get violationsTitle;

  /// No description provided for @totalDue.
  ///
  /// In ar, this message translates to:
  /// **'إجمالي المستحق'**
  String get totalDue;

  /// No description provided for @violationsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد مخالفات مسجلة عليك.'**
  String get violationsEmpty;

  /// No description provided for @violationDetails.
  ///
  /// In ar, this message translates to:
  /// **'تفاصيل المخالفة'**
  String get violationDetails;

  /// No description provided for @violationNo.
  ///
  /// In ar, this message translates to:
  /// **'رقم المخالفة'**
  String get violationNo;

  /// No description provided for @violationType.
  ///
  /// In ar, this message translates to:
  /// **'نوع المخالفة'**
  String get violationType;

  /// No description provided for @lawArticle.
  ///
  /// In ar, this message translates to:
  /// **'المادة القانونية'**
  String get lawArticle;

  /// No description provided for @articleLabel.
  ///
  /// In ar, this message translates to:
  /// **'المادة {number}'**
  String articleLabel(String number);

  /// No description provided for @dateTime.
  ///
  /// In ar, this message translates to:
  /// **'التاريخ والوقت'**
  String get dateTime;

  /// No description provided for @location.
  ///
  /// In ar, this message translates to:
  /// **'الموقع'**
  String get location;

  /// No description provided for @amount.
  ///
  /// In ar, this message translates to:
  /// **'المبلغ'**
  String get amount;

  /// No description provided for @payNow.
  ///
  /// In ar, this message translates to:
  /// **'دفع المخالفة'**
  String get payNow;

  /// No description provided for @paymentSummary.
  ///
  /// In ar, this message translates to:
  /// **'ملخص الدفع'**
  String get paymentSummary;

  /// No description provided for @paymentConfirmTitle.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد الدفع'**
  String get paymentConfirmTitle;

  /// No description provided for @paymentConfirmBody.
  ///
  /// In ar, this message translates to:
  /// **'سيتم خصم {amount} لسداد المخالفة رقم {number}.'**
  String paymentConfirmBody(String amount, String number);

  /// No description provided for @paymentSuccess.
  ///
  /// In ar, this message translates to:
  /// **'تم الدفع بنجاح'**
  String get paymentSuccess;

  /// No description provided for @receiptNo.
  ///
  /// In ar, this message translates to:
  /// **'رقم الإيصال'**
  String get receiptNo;

  /// No description provided for @paymentFailed.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر إتمام الدفع'**
  String get paymentFailed;

  /// No description provided for @paymentNoCharge.
  ///
  /// In ar, this message translates to:
  /// **'لم يتم خصم أي مبلغ.'**
  String get paymentNoCharge;

  /// No description provided for @goToPayment.
  ///
  /// In ar, this message translates to:
  /// **'متابعة إلى الدفع'**
  String get goToPayment;

  /// No description provided for @incidentTitle.
  ///
  /// In ar, this message translates to:
  /// **'الإبلاغ عن حادث'**
  String get incidentTitle;

  /// No description provided for @incStepLocation.
  ///
  /// In ar, this message translates to:
  /// **'الموقع'**
  String get incStepLocation;

  /// No description provided for @incStepDetails.
  ///
  /// In ar, this message translates to:
  /// **'التفاصيل'**
  String get incStepDetails;

  /// No description provided for @incStepReview.
  ///
  /// In ar, this message translates to:
  /// **'المراجعة'**
  String get incStepReview;

  /// No description provided for @mapHint.
  ///
  /// In ar, this message translates to:
  /// **'اسحب الدبوس إلى موقع الحادث'**
  String get mapHint;

  /// No description provided for @myLocation.
  ///
  /// In ar, this message translates to:
  /// **'موقعي الحالي'**
  String get myLocation;

  /// No description provided for @locationPin.
  ///
  /// In ar, this message translates to:
  /// **'موقع الحادث، اسحب لتغييره'**
  String get locationPin;

  /// No description provided for @incidentDescription.
  ///
  /// In ar, this message translates to:
  /// **'وصف الحادث'**
  String get incidentDescription;

  /// No description provided for @hasInjuries.
  ///
  /// In ar, this message translates to:
  /// **'يوجد مصابون'**
  String get hasInjuries;

  /// No description provided for @attachPhotos.
  ///
  /// In ar, this message translates to:
  /// **'إرفاق صور (حتى 5)'**
  String get attachPhotos;

  /// No description provided for @addPhoto.
  ///
  /// In ar, this message translates to:
  /// **'إضافة صورة'**
  String get addPhoto;

  /// No description provided for @removePhoto.
  ///
  /// In ar, this message translates to:
  /// **'حذف الصورة {index}'**
  String removePhoto(String index);

  /// No description provided for @emergencyBanner.
  ///
  /// In ar, this message translates to:
  /// **'إذا كان هناك خطر على الحياة اتصل بالطوارئ فوراً.'**
  String get emergencyBanner;

  /// No description provided for @callEmergency.
  ///
  /// In ar, this message translates to:
  /// **'اتصال بالطوارئ {number}'**
  String callEmergency(String number);

  /// No description provided for @sendReport.
  ///
  /// In ar, this message translates to:
  /// **'إرسال البلاغ'**
  String get sendReport;

  /// No description provided for @incidentSentTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم إرسال البلاغ'**
  String get incidentSentTitle;

  /// No description provided for @incidentNo.
  ///
  /// In ar, this message translates to:
  /// **'رقم البلاغ'**
  String get incidentNo;

  /// No description provided for @coordinates.
  ///
  /// In ar, this message translates to:
  /// **'الإحداثيات'**
  String get coordinates;

  /// No description provided for @photosCount.
  ///
  /// In ar, this message translates to:
  /// **'عدد الصور: {count}'**
  String photosCount(String count);

  /// No description provided for @incidentSentBody.
  ///
  /// In ar, this message translates to:
  /// **'تم تحويل بلاغك إلى أقرب وحدة مرور.'**
  String get incidentSentBody;

  /// No description provided for @recordsLicenses.
  ///
  /// In ar, this message translates to:
  /// **'رخصي'**
  String get recordsLicenses;

  /// No description provided for @recordsExams.
  ///
  /// In ar, this message translates to:
  /// **'نتائج الامتحانات'**
  String get recordsExams;

  /// No description provided for @recordsReceipts.
  ///
  /// In ar, this message translates to:
  /// **'إيصالات السداد'**
  String get recordsReceipts;

  /// No description provided for @recordsNoLicenses.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد رخص صادرة بعد.'**
  String get recordsNoLicenses;

  /// No description provided for @recordsNoExams.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد نتائج امتحانات.'**
  String get recordsNoExams;

  /// No description provided for @recordsNoReceipts.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد إيصالات سداد.'**
  String get recordsNoReceipts;

  /// No description provided for @lawsTitle.
  ///
  /// In ar, this message translates to:
  /// **'قوانين المرور'**
  String get lawsTitle;

  /// No description provided for @lawsSearch.
  ///
  /// In ar, this message translates to:
  /// **'ابحث برقم المادة أو نصها'**
  String get lawsSearch;

  /// No description provided for @lawsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد مواد مطابقة.'**
  String get lawsEmpty;

  /// No description provided for @fine.
  ///
  /// In ar, this message translates to:
  /// **'قيمة الغرامة'**
  String get fine;

  /// No description provided for @articleText.
  ///
  /// In ar, this message translates to:
  /// **'نص المادة'**
  String get articleText;

  /// No description provided for @topicSpeed.
  ///
  /// In ar, this message translates to:
  /// **'السرعة'**
  String get topicSpeed;

  /// No description provided for @topicSignals.
  ///
  /// In ar, this message translates to:
  /// **'الإشارات والأولوية'**
  String get topicSignals;

  /// No description provided for @topicDocuments.
  ///
  /// In ar, this message translates to:
  /// **'الوثائق والتراخيص'**
  String get topicDocuments;

  /// No description provided for @topicSafety.
  ///
  /// In ar, this message translates to:
  /// **'السلامة'**
  String get topicSafety;

  /// No description provided for @topicParking.
  ///
  /// In ar, this message translates to:
  /// **'الوقوف والانتظار'**
  String get topicParking;

  /// No description provided for @topicLoad.
  ///
  /// In ar, this message translates to:
  /// **'الحمولة'**
  String get topicLoad;

  /// No description provided for @notificationsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد إشعارات.'**
  String get notificationsEmpty;

  /// No description provided for @unreadLabel.
  ///
  /// In ar, this message translates to:
  /// **'غير مقروء'**
  String get unreadLabel;

  /// No description provided for @accountTitle.
  ///
  /// In ar, this message translates to:
  /// **'حسابي'**
  String get accountTitle;

  /// No description provided for @personalData.
  ///
  /// In ar, this message translates to:
  /// **'البيانات الشخصية'**
  String get personalData;

  /// No description provided for @changePassword.
  ///
  /// In ar, this message translates to:
  /// **'تغيير كلمة المرور'**
  String get changePassword;

  /// No description provided for @notificationSettings.
  ///
  /// In ar, this message translates to:
  /// **'إعدادات الإشعارات'**
  String get notificationSettings;

  /// No description provided for @logout.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الخروج'**
  String get logout;

  /// No description provided for @logoutConfirm.
  ///
  /// In ar, this message translates to:
  /// **'هل تريد تسجيل الخروج؟ ستبقى رخصك المحفوظة متاحة للإبراز.'**
  String get logoutConfirm;

  /// No description provided for @passwordChanged.
  ///
  /// In ar, this message translates to:
  /// **'تم تغيير كلمة المرور.'**
  String get passwordChanged;

  /// No description provided for @wrongCurrentPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور الحالية غير صحيحة'**
  String get wrongCurrentPassword;

  /// No description provided for @prefRequests.
  ///
  /// In ar, this message translates to:
  /// **'تحديثات الطلبات'**
  String get prefRequests;

  /// No description provided for @prefExams.
  ///
  /// In ar, this message translates to:
  /// **'تذكير مواعيد الامتحانات'**
  String get prefExams;

  /// No description provided for @prefViolations.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات الجديدة'**
  String get prefViolations;

  /// No description provided for @prefsSaved.
  ///
  /// In ar, this message translates to:
  /// **'تم حفظ الإعدادات.'**
  String get prefsSaved;

  /// No description provided for @accountStatusLabel.
  ///
  /// In ar, this message translates to:
  /// **'حالة الحساب'**
  String get accountStatusLabel;

  /// No description provided for @devTitle.
  ///
  /// In ar, this message translates to:
  /// **'وضع التطوير'**
  String get devTitle;

  /// No description provided for @devNormal.
  ///
  /// In ar, this message translates to:
  /// **'طبيعي'**
  String get devNormal;

  /// No description provided for @devFail.
  ///
  /// In ar, this message translates to:
  /// **'فرض فشل الطلبات'**
  String get devFail;

  /// No description provided for @devOffline.
  ///
  /// In ar, this message translates to:
  /// **'محاكاة انقطاع الاتصال'**
  String get devOffline;

  /// No description provided for @devApprove.
  ///
  /// In ar, this message translates to:
  /// **'اعتماد الحسابات المعلّقة (وهمي)'**
  String get devApprove;

  /// No description provided for @devAdvance.
  ///
  /// In ar, this message translates to:
  /// **'تقدّم الطلب النشط خطوة (وهمي)'**
  String get devAdvance;

  /// No description provided for @devDone.
  ///
  /// In ar, this message translates to:
  /// **'تم التنفيذ'**
  String get devDone;

  /// No description provided for @policeAppTitle.
  ///
  /// In ar, this message translates to:
  /// **'تطبيق رجل المرور'**
  String get policeAppTitle;

  /// No description provided for @fieldEmployeeNo.
  ///
  /// In ar, this message translates to:
  /// **'الرقم الوظيفي'**
  String get fieldEmployeeNo;

  /// No description provided for @policeLoginInvalid.
  ///
  /// In ar, this message translates to:
  /// **'الرقم الوظيفي أو كلمة المرور غير صحيحة'**
  String get policeLoginInvalid;

  /// No description provided for @quickLookup.
  ///
  /// In ar, this message translates to:
  /// **'الاستعلام السريع'**
  String get quickLookup;

  /// No description provided for @scanLicense.
  ///
  /// In ar, this message translates to:
  /// **'مسح رمز الرخصة'**
  String get scanLicense;

  /// No description provided for @lookupField.
  ///
  /// In ar, this message translates to:
  /// **'رقم الرخصة أو الرقم الوطني'**
  String get lookupField;

  /// No description provided for @lookupAction.
  ///
  /// In ar, this message translates to:
  /// **'استعلام'**
  String get lookupAction;

  /// No description provided for @lookupEmptyQuery.
  ///
  /// In ar, this message translates to:
  /// **'أدخل رقم الرخصة أو الرقم الوطني'**
  String get lookupEmptyQuery;

  /// No description provided for @cardRecordViolation.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل مخالفة'**
  String get cardRecordViolation;

  /// No description provided for @cardIncoming.
  ///
  /// In ar, this message translates to:
  /// **'البلاغات الواردة'**
  String get cardIncoming;

  /// No description provided for @newCountLabel.
  ///
  /// In ar, this message translates to:
  /// **'{count} جديد'**
  String newCountLabel(String count);

  /// No description provided for @todaySummary.
  ///
  /// In ar, this message translates to:
  /// **'ملخص اليوم'**
  String get todaySummary;

  /// No description provided for @summaryViolations.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات المسجلة'**
  String get summaryViolations;

  /// No description provided for @summaryIncidents.
  ///
  /// In ar, this message translates to:
  /// **'البلاغات المعالجة'**
  String get summaryIncidents;

  /// No description provided for @scanTitle.
  ///
  /// In ar, this message translates to:
  /// **'مسح رمز الرخصة'**
  String get scanTitle;

  /// No description provided for @scanGuide.
  ///
  /// In ar, this message translates to:
  /// **'ضع رمز QR الخاص بالرخصة داخل الإطار'**
  String get scanGuide;

  /// No description provided for @torchOn.
  ///
  /// In ar, this message translates to:
  /// **'تشغيل الإضاءة'**
  String get torchOn;

  /// No description provided for @torchOff.
  ///
  /// In ar, this message translates to:
  /// **'إطفاء الإضاءة'**
  String get torchOff;

  /// No description provided for @manualEntry.
  ///
  /// In ar, this message translates to:
  /// **'إدخال يدوي'**
  String get manualEntry;

  /// No description provided for @simulateValid.
  ///
  /// In ar, this message translates to:
  /// **'محاكاة مسح ناجح (وضع وهمي)'**
  String get simulateValid;

  /// No description provided for @simulateForged.
  ///
  /// In ar, this message translates to:
  /// **'محاكاة مسح فاشل (وضع وهمي)'**
  String get simulateForged;

  /// No description provided for @cameraUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تشغيل الكاميرا. استخدم الإدخال اليدوي.'**
  String get cameraUnavailable;

  /// No description provided for @lookupTitle.
  ///
  /// In ar, this message translates to:
  /// **'نتيجة الاستعلام'**
  String get lookupTitle;

  /// No description provided for @resultValid.
  ///
  /// In ar, this message translates to:
  /// **'رخصة سارية'**
  String get resultValid;

  /// No description provided for @resultExpired.
  ///
  /// In ar, this message translates to:
  /// **'رخصة منتهية'**
  String get resultExpired;

  /// No description provided for @resultSuspended.
  ///
  /// In ar, this message translates to:
  /// **'رخصة موقوفة'**
  String get resultSuspended;

  /// No description provided for @resultReplaced.
  ///
  /// In ar, this message translates to:
  /// **'رخصة مستبدلة'**
  String get resultReplaced;

  /// No description provided for @resultNotFound.
  ///
  /// In ar, this message translates to:
  /// **'غير موجودة'**
  String get resultNotFound;

  /// No description provided for @resultInvalid.
  ///
  /// In ar, this message translates to:
  /// **'رمز غير صالح أو مزوّر'**
  String get resultInvalid;

  /// No description provided for @resultNotFoundHint.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد رخصة بهذا الرقم أو الرمز.'**
  String get resultNotFoundHint;

  /// No description provided for @resultInvalidHint.
  ///
  /// In ar, this message translates to:
  /// **'لم يتم التحقق من توقيع الرمز، وقد تكون الوثيقة مزوّرة.'**
  String get resultInvalidHint;

  /// No description provided for @unpaidCount.
  ///
  /// In ar, this message translates to:
  /// **'المخالفات غير المدفوعة'**
  String get unpaidCount;

  /// No description provided for @newLookup.
  ///
  /// In ar, this message translates to:
  /// **'استعلام جديد'**
  String get newLookup;

  /// No description provided for @vStepHolder.
  ///
  /// In ar, this message translates to:
  /// **'المخالف والمخالفة'**
  String get vStepHolder;

  /// No description provided for @vStepNotes.
  ///
  /// In ar, this message translates to:
  /// **'الملاحظات'**
  String get vStepNotes;

  /// No description provided for @vStepReview.
  ///
  /// In ar, this message translates to:
  /// **'المراجعة'**
  String get vStepReview;

  /// No description provided for @holderSection.
  ///
  /// In ar, this message translates to:
  /// **'صاحب الوثيقة'**
  String get holderSection;

  /// No description provided for @holderNotSelected.
  ///
  /// In ar, this message translates to:
  /// **'ابحث عن صاحب الوثيقة برقم الرخصة أو الرقم الوطني.'**
  String get holderNotSelected;

  /// No description provided for @changeHolder.
  ///
  /// In ar, this message translates to:
  /// **'تغيير'**
  String get changeHolder;

  /// No description provided for @plateNo.
  ///
  /// In ar, this message translates to:
  /// **'رقم اللوحة'**
  String get plateNo;

  /// No description provided for @violationTypeLabel.
  ///
  /// In ar, this message translates to:
  /// **'نوع المخالفة'**
  String get violationTypeLabel;

  /// No description provided for @searchViolationType.
  ///
  /// In ar, this message translates to:
  /// **'ابحث برقم المادة أو وصف المخالفة'**
  String get searchViolationType;

  /// No description provided for @fineReadOnly.
  ///
  /// In ar, this message translates to:
  /// **'قيمة الغرامة (من المادة القانونية)'**
  String get fineReadOnly;

  /// No description provided for @locationAuto.
  ///
  /// In ar, this message translates to:
  /// **'الموقع (يُلتقط آلياً)'**
  String get locationAuto;

  /// No description provided for @locating.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ تحديد الموقع…'**
  String get locating;

  /// No description provided for @locationUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحديد الموقع. أعد المحاولة.'**
  String get locationUnavailable;

  /// No description provided for @officerNotes.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظات رجل المرور'**
  String get officerNotes;

  /// No description provided for @confirmRecordTitle.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد تسجيل المخالفة'**
  String get confirmRecordTitle;

  /// No description provided for @confirmRecordBody.
  ///
  /// In ar, this message translates to:
  /// **'سيتم تسجيل مخالفة «{type}» بقيمة {amount} على {name}.'**
  String confirmRecordBody(String type, String amount, String name);

  /// No description provided for @recordSubmit.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل المخالفة'**
  String get recordSubmit;

  /// No description provided for @violationRecordedTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم تسجيل المخالفة'**
  String get violationRecordedTitle;

  /// No description provided for @selectHolderError.
  ///
  /// In ar, this message translates to:
  /// **'اختر صاحب الوثيقة أولاً'**
  String get selectHolderError;

  /// No description provided for @selectTypeError.
  ///
  /// In ar, this message translates to:
  /// **'اختر نوع المخالفة'**
  String get selectTypeError;

  /// No description provided for @incomingTitle.
  ///
  /// In ar, this message translates to:
  /// **'البلاغات الواردة'**
  String get incomingTitle;

  /// No description provided for @incomingEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد بلاغات في هذا التصنيف.'**
  String get incomingEmpty;

  /// No description provided for @incidentTypeAccident.
  ///
  /// In ar, this message translates to:
  /// **'حادث مروري'**
  String get incidentTypeAccident;

  /// No description provided for @distanceFromUnit.
  ///
  /// In ar, this message translates to:
  /// **'يبعد {km} كم'**
  String distanceFromUnit(String km);

  /// No description provided for @minutesAgo.
  ///
  /// In ar, this message translates to:
  /// **'منذ {minutes} دقيقة'**
  String minutesAgo(String minutes);

  /// No description provided for @hoursAgo.
  ///
  /// In ar, this message translates to:
  /// **'منذ {hours} ساعة'**
  String hoursAgo(String hours);

  /// No description provided for @injuriesBadge.
  ///
  /// In ar, this message translates to:
  /// **'مصابون'**
  String get injuriesBadge;

  /// No description provided for @incidentDetailsTitle.
  ///
  /// In ar, this message translates to:
  /// **'تفاصيل البلاغ'**
  String get incidentDetailsTitle;

  /// No description provided for @reporter.
  ///
  /// In ar, this message translates to:
  /// **'مقدّم البلاغ'**
  String get reporter;

  /// No description provided for @assignedUnit.
  ///
  /// In ar, this message translates to:
  /// **'الوحدة المكلفة'**
  String get assignedUnit;

  /// No description provided for @notAssigned.
  ///
  /// In ar, this message translates to:
  /// **'لم تُسند بعد'**
  String get notAssigned;

  /// No description provided for @startProcessing.
  ///
  /// In ar, this message translates to:
  /// **'بدء المعالجة'**
  String get startProcessing;

  /// No description provided for @closeIncident.
  ///
  /// In ar, this message translates to:
  /// **'إغلاق البلاغ'**
  String get closeIncident;

  /// No description provided for @closeNote.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظة الإغلاق'**
  String get closeNote;

  /// No description provided for @closeNoteRequired.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظة الإغلاق إلزامية'**
  String get closeNoteRequired;

  /// No description provided for @openInMaps.
  ///
  /// In ar, this message translates to:
  /// **'فتح في الخرائط'**
  String get openInMaps;

  /// No description provided for @incidentStarted.
  ///
  /// In ar, this message translates to:
  /// **'بدأت معالجة البلاغ.'**
  String get incidentStarted;

  /// No description provided for @incidentClosedToast.
  ///
  /// In ar, this message translates to:
  /// **'تم إغلاق البلاغ.'**
  String get incidentClosedToast;

  /// No description provided for @photoN.
  ///
  /// In ar, this message translates to:
  /// **'الصورة {index}'**
  String photoN(String index);

  /// No description provided for @distanceLabel.
  ///
  /// In ar, this message translates to:
  /// **'المسافة'**
  String get distanceLabel;

  /// No description provided for @photosTitle.
  ///
  /// In ar, this message translates to:
  /// **'الصور'**
  String get photosTitle;

  /// No description provided for @employeeNo.
  ///
  /// In ar, this message translates to:
  /// **'الرقم الوظيفي'**
  String get employeeNo;

  /// No description provided for @unit.
  ///
  /// In ar, this message translates to:
  /// **'الوحدة'**
  String get unit;

  /// No description provided for @logoutConfirmPolice.
  ///
  /// In ar, this message translates to:
  /// **'هل تريد تسجيل الخروج من التطبيق؟'**
  String get logoutConfirmPolice;

  /// No description provided for @officerName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم'**
  String get officerName;

  /// No description provided for @outsideServiceArea.
  ///
  /// In ar, this message translates to:
  /// **'الموقع خارج نطاق الخدمة. المنظومة تغطي مدينة طرابلس فقط.'**
  String get outsideServiceArea;

  /// No description provided for @loginSuspendedReason.
  ///
  /// In ar, this message translates to:
  /// **'هذا الحساب موقوف. السبب: {reason}'**
  String loginSuspendedReason(String reason);

  /// No description provided for @postponeExam.
  ///
  /// In ar, this message translates to:
  /// **'تأجيل الموعد'**
  String get postponeExam;

  /// No description provided for @postponeConfirmTitle.
  ///
  /// In ar, this message translates to:
  /// **'تأجيل موعد الامتحان'**
  String get postponeConfirmTitle;

  /// No description provided for @postponeConfirmBody.
  ///
  /// In ar, this message translates to:
  /// **'سيُلغى موعدك الحالي ويُتاح مقعدك لغيرك، ثم تحدد الإدارة موعداً جديداً وتُشعرك به. يمكنك التأجيل مرتين كحد أقصى، وقبل الموعد بـ24 ساعة على الأقل.'**
  String get postponeConfirmBody;

  /// No description provided for @examPostponedToast.
  ///
  /// In ar, this message translates to:
  /// **'تم إلغاء الموعد. ستحدد الإدارة موعداً جديداً.'**
  String get examPostponedToast;

  /// No description provided for @awaitingNewExamDate.
  ///
  /// In ar, this message translates to:
  /// **'بانتظار تحديد موعد جديد من الإدارة'**
  String get awaitingNewExamDate;

  /// No description provided for @currentAppointment.
  ///
  /// In ar, this message translates to:
  /// **'موعدك الحالي'**
  String get currentAppointment;

  /// No description provided for @cannotPostpone.
  ///
  /// In ar, this message translates to:
  /// **'لا يمكن التأجيل الآن: إما أن الموعد بعد أقل من 24 ساعة، أو استُنفد عدد مرات التأجيل.'**
  String get cannotPostpone;

  /// No description provided for @changePhone.
  ///
  /// In ar, this message translates to:
  /// **'تغيير رقم الهاتف'**
  String get changePhone;

  /// No description provided for @fieldNewPhone.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف الجديد'**
  String get fieldNewPhone;

  /// No description provided for @sendCode.
  ///
  /// In ar, this message translates to:
  /// **'إرسال الرمز'**
  String get sendCode;

  /// No description provided for @codeSentTo.
  ///
  /// In ar, this message translates to:
  /// **'أُرسل رمز التحقق إلى {phone}'**
  String codeSentTo(String phone);

  /// No description provided for @phoneChanged.
  ///
  /// In ar, this message translates to:
  /// **'تم تغيير رقم الهاتف.'**
  String get phoneChanged;

  /// No description provided for @phoneTaken.
  ///
  /// In ar, this message translates to:
  /// **'هذا الرقم مسجّل لحساب آخر.'**
  String get phoneTaken;

  /// No description provided for @correctionTitle.
  ///
  /// In ar, this message translates to:
  /// **'طلب تصحيح البيانات'**
  String get correctionTitle;

  /// No description provided for @correctionHint.
  ///
  /// In ar, this message translates to:
  /// **'الاسم والرقم الوطني وتاريخ الميلاد اعتُمدت من الإدارة عند فتح الحساب، فلا تُعدَّل إلا بعد مراجعة طلبك.'**
  String get correctionHint;

  /// No description provided for @correctionReason.
  ///
  /// In ar, this message translates to:
  /// **'سبب التصحيح'**
  String get correctionReason;

  /// No description provided for @submitCorrection.
  ///
  /// In ar, this message translates to:
  /// **'إرسال الطلب'**
  String get submitCorrection;

  /// No description provided for @correctionSent.
  ///
  /// In ar, this message translates to:
  /// **'أُرسل طلبك وسيراجعه موظف الحسابات.'**
  String get correctionSent;

  /// No description provided for @correctionNothingChanged.
  ///
  /// In ar, this message translates to:
  /// **'لم تغيّر أي بيانات.'**
  String get correctionNothingChanged;

  /// No description provided for @correctionAlreadyPending.
  ///
  /// In ar, this message translates to:
  /// **'لديك طلب تصحيح قيد المراجعة.'**
  String get correctionAlreadyPending;

  /// No description provided for @myCorrections.
  ///
  /// In ar, this message translates to:
  /// **'طلباتي السابقة'**
  String get myCorrections;

  /// No description provided for @correctionPending.
  ///
  /// In ar, this message translates to:
  /// **'قيد المراجعة'**
  String get correctionPending;

  /// No description provided for @correctionApproved.
  ///
  /// In ar, this message translates to:
  /// **'معتمد'**
  String get correctionApproved;

  /// No description provided for @correctionRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوض'**
  String get correctionRejected;

  /// No description provided for @correctionRequested.
  ///
  /// In ar, this message translates to:
  /// **'المطلوب: {changes}'**
  String correctionRequested(String changes);
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
