import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../app/providers.dart';

/// Signed-in traffic officer (null when signed out).
class OfficerSessionController extends AsyncNotifier<OfficerSession?> {
  @override
  Future<OfficerSession?> build() => ref.read(repositoriesProvider).officerAuth.currentSession();

  void signedIn(OfficerSession session) => state = AsyncData(session);

  Future<void> logout() async {
    try {
      await ref.read(repositoriesProvider).officerAuth.logout();
    } finally {
      state = const AsyncData(null);
    }
  }
}

final officerSessionProvider = AsyncNotifierProvider<OfficerSessionController, OfficerSession?>(OfficerSessionController.new);

final incomingIncidentsProvider =
    FutureProvider<List<IncomingIncident>>((ref) => ref.watch(repositoriesProvider).incidents.incoming());

final incomingIncidentProvider =
    FutureProvider.family<IncomingIncident, String>((ref, id) => ref.watch(repositoriesProvider).incidents.getIncoming(id));

final dailySummaryProvider = FutureProvider<DailySummary>((ref) => ref.watch(repositoriesProvider).violations.officerSummary());

/// A lookup request: a scanned QR payload or a typed licence / national number.
typedef LookupQuery = ({String? qr, String? number});

final lookupProvider = FutureProvider.autoDispose.family<LookupResult, LookupQuery>((ref, q) {
  final docs = ref.watch(repositoriesProvider).documents;
  return q.qr != null ? docs.lookupByQr(q.qr!) : docs.lookupByNumber(q.number ?? '');
});

/// Refreshes the officer's data after a mutation.
void invalidatePoliceData(WidgetRef ref) {
  ref
    ..invalidate(incomingIncidentsProvider)
    ..invalidate(incomingIncidentProvider)
    ..invalidate(dailySummaryProvider);
}

/// «منذ … دقيقة / ساعة».
String elapsedLabel(AppLocalizations l, DateTime since) {
  final minutes = Clock.now().difference(since).inMinutes.clamp(0, 1 << 30);
  return minutes < 120 ? l.minutesAgo('$minutes') : l.hoursAgo('${(minutes / 60).round()}');
}
