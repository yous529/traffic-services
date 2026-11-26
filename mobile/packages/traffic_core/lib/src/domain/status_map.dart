import 'package:flutter/painting.dart';

import '../../l10n/gen/app_localizations.dart';
import '../design/tokens.dart';
import 'enums.dart';

/// Visual tone of a status — each maps to one design token.
enum Tone {
  primary(AppColors.primary),
  success(AppColors.success),
  warning(AppColors.warning),
  danger(AppColors.danger),
  accent(AppColors.accent),
  muted(AppColors.textMuted);

  const Tone(this.color);
  final Color color;
}

/// A status resolved to its text and tone — the single map used by StatusBadge (spec §0.5/§0.7).
class StatusDef {
  const StatusDef(this.label, this.tone);
  final String label;
  final Tone tone;
}

extension RequestStatusDef on RequestStatus {
  StatusDef def(AppLocalizations l) => switch (this) {
        RequestStatus.underReview => StatusDef(l.statusUnderReview, Tone.warning),
        RequestStatus.rejected => StatusDef(l.statusRejected, Tone.danger),
        RequestStatus.eyeExamScheduled => StatusDef(l.statusEyeScheduled, Tone.primary),
        RequestStatus.eyeExamFailed => StatusDef(l.statusEyeFailed, Tone.danger),
        RequestStatus.drivingExamScheduled => StatusDef(l.statusDrivingScheduled, Tone.primary),
        RequestStatus.drivingExamFailed => StatusDef(l.statusDrivingFailed, Tone.danger),
        RequestStatus.awaitingIssuance => StatusDef(l.statusAwaitingIssuance, Tone.accent),
        RequestStatus.issued => StatusDef(l.statusIssued, Tone.success),
        RequestStatus.activated => StatusDef(l.statusActivated, Tone.success),
      };
}

extension AccountStatusDef on AccountStatus {
  StatusDef def(AppLocalizations l) => switch (this) {
        AccountStatus.pending => StatusDef(l.accountPending, Tone.warning),
        AccountStatus.active => StatusDef(l.accountActive, Tone.success),
        AccountStatus.rejected => StatusDef(l.accountRejected, Tone.danger),
        AccountStatus.suspended => StatusDef(l.accountSuspended, Tone.danger),
      };
}

extension DocumentStatusDef on DocumentStatus {
  StatusDef def(AppLocalizations l) => switch (this) {
        DocumentStatus.active => StatusDef(l.docActive, Tone.success),
        DocumentStatus.expired => StatusDef(l.docExpired, Tone.danger),
        DocumentStatus.replaced => StatusDef(l.docReplaced, Tone.warning),
        DocumentStatus.suspended => StatusDef(l.docSuspended, Tone.danger),
      };
}

extension ViolationStatusDef on ViolationStatus {
  StatusDef def(AppLocalizations l) => switch (this) {
        ViolationStatus.unpaid => StatusDef(l.violationUnpaid, Tone.danger),
        ViolationStatus.paid => StatusDef(l.violationPaid, Tone.success),
      };
}

extension ExamResultDef on ExamResult {
  StatusDef def(AppLocalizations l) => switch (this) {
        ExamResult.pass => StatusDef(l.resultPass, Tone.success),
        ExamResult.fail => StatusDef(l.resultFail, Tone.danger),
        ExamResult.absent => StatusDef(l.resultAbsent, Tone.warning),
      };
}

extension IncidentStatusDef on IncidentStatus {
  StatusDef def(AppLocalizations l) => switch (this) {
        IncidentStatus.newReport => StatusDef(l.incidentNew, Tone.danger),
        IncidentStatus.inProgress => StatusDef(l.incidentInProgress, Tone.warning),
        IncidentStatus.closed => StatusDef(l.incidentClosed, Tone.success),
      };
}

/// Stages shown in the request timeline, per request type (spec §0.7 paths).
const Map<RequestType, List<RequestStatus>> kRequestPaths = {
  RequestType.newLicense: [
    RequestStatus.underReview,
    RequestStatus.eyeExamScheduled,
    RequestStatus.drivingExamScheduled,
    RequestStatus.awaitingIssuance,
    RequestStatus.issued,
  ],
  RequestType.renewal: [RequestStatus.underReview, RequestStatus.issued],
  RequestType.conversion: [RequestStatus.underReview, RequestStatus.activated],
};

/// Position of a status on its path (failed exams sit on the stage they failed).
int pathIndex(RequestType type, RequestStatus s) {
  final path = kRequestPaths[type]!;
  final mapped = switch (s) {
    RequestStatus.eyeExamFailed => RequestStatus.eyeExamScheduled,
    RequestStatus.drivingExamFailed => RequestStatus.drivingExamScheduled,
    RequestStatus.rejected => RequestStatus.underReview,
    _ => s,
  };
  return path.indexOf(mapped);
}
