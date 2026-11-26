import 'package:traffic_core/traffic_core.dart';

/// One document of a wizard: upload state + the dates/numbers the citizen enters.
class DocSlot {
  const DocSlot({this.ui = const UploadEmpty(), this.file, this.issueDate, this.certNumber = '', this.lastPicked});

  final UploadUiState ui;
  final UploadedFile? file;
  final DateTime? issueDate;
  final String certNumber;

  /// Kept so a failed upload can be retried without picking again.
  final PickedFile? lastPicked;

  DocSlot copyWith({UploadUiState? ui, UploadedFile? file, bool clearFile = false, DateTime? issueDate, String? certNumber, PickedFile? lastPicked}) => DocSlot(
        ui: ui ?? this.ui,
        file: clearFile ? null : (file ?? this.file),
        issueDate: issueDate ?? this.issueDate,
        certNumber: certNumber ?? this.certNumber,
        lastPicked: lastPicked ?? this.lastPicked,
      );

  RequestDocument? toDocument(FileType type) =>
      file == null ? null : RequestDocument(type: type, file: file!, issueDate: issueDate, certificateNumber: certNumber.isEmpty ? null : certNumber);

  static DocSlot fromDocument(RequestDocument d) => DocSlot(
        ui: UploadUploaded(d.file.fileName, d.file.bytes),
        file: d.file,
        issueDate: d.issueDate,
        certNumber: d.certificateNumber ?? '',
      );
}

/// Runs one upload and reports each state change (progress → uploaded / rejected / failed).
Future<void> runUpload({
  required DocumentRepository repo,
  required FileType type,
  required PickedFile picked,
  required AppLocalizations l,
  required void Function(DocSlot Function(DocSlot) update) emit,
}) async {
  emit((s) => s.copyWith(ui: UploadInProgress(0, picked.name), clearFile: true, lastPicked: picked));
  try {
    await for (final event in repo.upload(type, picked)) {
      switch (event) {
        case UploadProgress(:final fraction):
          emit((s) => s.copyWith(ui: UploadInProgress(fraction, picked.name)));
        case UploadDone(:final file):
          emit((s) => s.copyWith(ui: UploadUploaded(file.fileName, file.bytes), file: file));
        case UploadRejected(:final reason):
          emit((s) => s.copyWith(
              ui: UploadRejectedState(reason == 'too_large' ? l.uploadTooLarge : l.uploadBadType, fileName: picked.name)));
      }
    }
  } catch (_) {
    emit((s) => s.copyWith(ui: UploadFailedState(picked.name)));
  }
}

/// Validity check of spec §0.8 for documents that have one. Returns the message or null.
String? expiryError(FileType type, DateTime? issueDate, AppSettings settings, AppLocalizations l) {
  if (issueDate == null) return null;
  final days = daysSince(issueDate);
  if (type == FileType.birthCert && days > settings.birthCertValidityDays) return l.birthCertExpired;
  if (type == FileType.criminalRecordCert && days > settings.criminalCertValidityDays) return l.criminalCertExpired;
  return null;
}
