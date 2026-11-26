import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../app/providers.dart';

/// Data providers of the citizen flavour. Each screen watches one of these and
/// renders loading / empty / error / offline through `AsyncValueView`.

final myRequestsProvider = FutureProvider<List<LicenseRequest>>((ref) => ref.watch(repositoriesProvider).licenseRequests.myRequests());

final requestProvider = FutureProvider.family<LicenseRequest, String>((ref, id) => ref.watch(repositoriesProvider).licenseRequests.get(id));

final myLicensesProvider = FutureProvider<List<LicenseDocument>>((ref) => ref.watch(repositoriesProvider).documents.myLicenses());

final myViolationsProvider = FutureProvider<List<Violation>>((ref) => ref.watch(repositoriesProvider).violations.myViolations());

final violationProvider = FutureProvider.family<Violation, String>((ref, id) => ref.watch(repositoriesProvider).violations.get(id));

final receiptsProvider = FutureProvider<List<PaymentReceipt>>((ref) => ref.watch(repositoriesProvider).violations.receipts());

final examResultsProvider = FutureProvider<List<ExamBooking>>((ref) => ref.watch(repositoriesProvider).exams.myResults());

final notificationsProvider = FutureProvider<List<AppNotification>>((ref) => ref.watch(repositoriesProvider).notifications.list());

final profileProvider = FutureProvider<CitizenProfile>((ref) => ref.watch(repositoriesProvider).users.profile());

final notificationPrefsProvider = FutureProvider<NotificationPrefs>((ref) => ref.watch(repositoriesProvider).users.notificationPrefs());

/// Licences saved on this device (offline display, no login).
final offlineLicensesProvider = FutureProvider.autoDispose<List<LicenseDocument>>((ref) => ref.watch(offlineLicenseStoreProvider).read());

/// The request shown on the home card: the newest one not yet issued/activated.
LicenseRequest? activeRequest(List<LicenseRequest> all) {
  final open = all.where((r) => r.isOpen).toList()..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  return open.firstOrNull;
}

/// Refreshes every citizen data provider (after a mutation or a dev-panel action).
void invalidateCitizenData(WidgetRef ref) {
  ref
    ..invalidate(myRequestsProvider)
    ..invalidate(requestProvider)
    ..invalidate(myLicensesProvider)
    ..invalidate(myViolationsProvider)
    ..invalidate(violationProvider)
    ..invalidate(receiptsProvider)
    ..invalidate(examResultsProvider)
    ..invalidate(notificationsProvider);
}
