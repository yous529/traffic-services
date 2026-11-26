import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';
import 'document_slot.dart';

const kLicenseDocTypes = [
  FileType.idOrPassport,
  FileType.birthCert,
  FileType.residenceCert,
  FileType.personalPhoto,
  FileType.criminalRecordCert,
];

/// Everything the wizard needs to decide eligibility, loaded once.
class WizardContext {
  const WizardContext({required this.profile, required this.licenses, required this.requests, required this.settings});
  final CitizenProfile profile;
  final List<LicenseDocument> licenses;
  final List<LicenseRequest> requests;
  final AppSettings settings;
}

final wizardContextProvider = FutureProvider.autoDispose<WizardContext>((ref) async {
  final repos = ref.watch(repositoriesProvider);
  final results = await Future.wait<Object>([
    repos.users.profile(),
    repos.documents.myLicenses(),
    repos.licenseRequests.myRequests(),
    repos.settings.get(),
  ]);
  return WizardContext(
    profile: results[0] as CitizenProfile,
    licenses: results[1] as List<LicenseDocument>,
    requests: results[2] as List<LicenseRequest>,
    settings: results[3] as AppSettings,
  );
});

class LicenseWizardState {
  const LicenseWizardState({
    this.initialized = false,
    this.step = 0,
    this.type = RequestType.newLicense,
    this.category,
    this.renewLicenseNo,
    this.passportName,
    this.contactPhone = '',
    this.docs = const {},
    this.resubmitId,
    this.showErrors = false,
    this.submitting = false,
  });

  final bool initialized;
  final int step;
  final RequestType type;
  final LicenseCategory? category;
  final String? renewLicenseNo;
  final PersonName? passportName;
  final String contactPhone;
  final Map<FileType, DocSlot> docs;
  final String? resubmitId;

  /// True once the citizen tried to leave a step with missing input.
  final bool showErrors;
  final bool submitting;

  DocSlot slot(FileType t) => docs[t] ?? const DocSlot();

  LicenseWizardState copyWith({
    bool? initialized,
    int? step,
    RequestType? type,
    LicenseCategory? category,
    bool clearCategory = false,
    String? renewLicenseNo,
    bool clearRenew = false,
    PersonName? passportName,
    String? contactPhone,
    Map<FileType, DocSlot>? docs,
    String? resubmitId,
    bool? showErrors,
    bool? submitting,
  }) =>
      LicenseWizardState(
        initialized: initialized ?? this.initialized,
        step: step ?? this.step,
        type: type ?? this.type,
        category: clearCategory ? null : (category ?? this.category),
        renewLicenseNo: clearRenew ? null : (renewLicenseNo ?? this.renewLicenseNo),
        passportName: passportName ?? this.passportName,
        contactPhone: contactPhone ?? this.contactPhone,
        docs: docs ?? this.docs,
        resubmitId: resubmitId ?? this.resubmitId,
        showErrors: showErrors ?? this.showErrors,
        submitting: submitting ?? this.submitting,
      );
}

/// Draft of the new/renewal wizard. Kept for the wizard's lifetime, so moving back
/// and forth between steps never loses input (spec §0.9-3).
class LicenseWizardController extends Notifier<LicenseWizardState> {
  @override
  LicenseWizardState build() => const LicenseWizardState();

  void init({required RequestType type, required CitizenProfile profile, LicenseRequest? resubmit}) {
    if (state.initialized) return;
    state = LicenseWizardState(
      initialized: true,
      type: resubmit?.type ?? type,
      category: resubmit?.category,
      renewLicenseNo: resubmit?.renewedLicenseNo,
      passportName: resubmit?.passportName ?? profile.name,
      contactPhone: resubmit?.contactPhone ?? profile.phone,
      resubmitId: resubmit?.id,
      docs: {for (final d in resubmit?.documents ?? const <RequestDocument>[]) d.type: DocSlot.fromDocument(d)},
    );
  }

  void setType(RequestType t) => state = state.copyWith(type: t, clearCategory: true, clearRenew: true, showErrors: false);
  void setCategory(LicenseCategory c) => state = state.copyWith(category: c);
  void selectRenewal(LicenseDocument doc) => state = state.copyWith(category: doc.category, renewLicenseNo: doc.licenseNo);
  void setPassportName(PersonName n) => state = state.copyWith(passportName: n);
  void setContactPhone(String p) => state = state.copyWith(contactPhone: p);
  void setShowErrors(bool v) => state = state.copyWith(showErrors: v);
  void goTo(int step) => state = state.copyWith(step: step, showErrors: false);
  void setSubmitting(bool v) => state = state.copyWith(submitting: v);

  void updateSlot(FileType t, DocSlot Function(DocSlot) f) => state = state.copyWith(docs: {...state.docs, t: f(state.slot(t))});

  Future<void> pick(FileType t, AppLocalizations l, {bool camera = false}) async {
    final picked = await ref.read(filePickerProvider).pick(camera: camera);
    if (picked == null) return;
    await _upload(t, picked, l);
  }

  Future<void> retry(FileType t, AppLocalizations l) async {
    final picked = state.slot(t).lastPicked;
    if (picked != null) await _upload(t, picked, l);
  }

  Future<void> _upload(FileType t, PickedFile picked, AppLocalizations l) => runUpload(
        repo: ref.read(repositoriesProvider).documents,
        type: t,
        picked: picked,
        l: l,
        emit: (f) => updateSlot(t, f),
      );

  LicenseRequestDraft toDraft() => LicenseRequestDraft(
        type: state.type,
        category: state.category!,
        passportName: state.passportName!,
        contactPhone: state.contactPhone,
        renewedLicenseNo: state.type == RequestType.renewal ? state.renewLicenseNo : null,
        documents: [for (final t in kLicenseDocTypes) ?state.slot(t).toDocument(t)],
      );
}

final licenseWizardProvider = NotifierProvider.autoDispose<LicenseWizardController, LicenseWizardState>(LicenseWizardController.new);

/// Why a category cannot be chosen for a new licence (null = eligible).
String? newCategoryBlock(LicenseCategory c, WizardContext ctx, AppLocalizations l, {String? ignoreRequestId}) {
  final age = ageOn(ctx.profile.birthDate, Clock.today());
  final minAge = ctx.settings.minAge(c);
  if (age < minAge) return l.categoryAgeReason('$minAge');
  if (ctx.licenses.any((d) => d.category == c && d.status == DocumentStatus.active)) return l.categoryHasLicense;
  if (ctx.requests.any((r) => r.category == c && r.isOpen && r.id != ignoreRequestId && r.status != RequestStatus.rejected)) {
    return l.categoryHasOpenRequest;
  }
  return null;
}

/// Why a category cannot be renewed (null = eligible).
String? renewalCategoryBlock(LicenseCategory c, WizardContext ctx, AppLocalizations l, {String? ignoreRequestId}) {
  if (!ctx.licenses.any((d) => d.category == c && d.status != DocumentStatus.replaced)) return l.categoryNoLicense;
  if (ctx.requests.any((r) => r.category == c && r.isOpen && r.id != ignoreRequestId && r.status != RequestStatus.rejected)) {
    return l.categoryHasOpenRequest;
  }
  return null;
}
