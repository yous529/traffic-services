import 'dart:typed_data';

import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../police_providers.dart';

/// «البلاغات الواردة» with status filters (spec §2.2).
class IncomingIncidentsScreen extends ConsumerStatefulWidget {
  const IncomingIncidentsScreen({super.key});

  @override
  ConsumerState<IncomingIncidentsScreen> createState() => _IncomingIncidentsScreenState();
}

class _IncomingIncidentsScreenState extends ConsumerState<IncomingIncidentsScreen> {
  IncidentStatus _filter = IncidentStatus.newReport;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final value = ref.watch(incomingIncidentsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.incomingTitle)),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Row(children: [
            for (final s in IncidentStatus.values) ...[
              Expanded(
                child: ChoiceChip(
                  label: SizedBox(width: double.infinity, child: Text(s.def(l).label, textAlign: TextAlign.center)),
                  selected: _filter == s,
                  onSelected: (_) => setState(() => _filter = s),
                ),
              ),
              if (s != IncidentStatus.values.last) const SizedBox(width: AppSpacing.sm),
            ],
          ]),
        ),
        Expanded(
          child: AsyncValueView<List<IncomingIncident>>(
            value: value,
            onRetry: () => ref.invalidate(incomingIncidentsProvider),
            isEmpty: (all) => all.where((i) => i.status == _filter).isEmpty,
            empty: EmptyView(icon: Icons.inbox_outlined, message: l.incomingEmpty),
            data: (all) {
              final list = all.where((i) => i.status == _filter).toList();
              return RefreshIndicator(
                onRefresh: () => ref.refresh(incomingIncidentsProvider.future),
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 0, AppSpacing.lg, AppSpacing.lg),
                  itemCount: list.length,
                  separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
                  itemBuilder: (_, i) {
                    final inc = list[i];
                    return AppCard(
                      onTap: () => context.push('/incidents/${inc.id}'),
                      borderColor: inc.hasInjuries ? AppColors.danger : null,
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        TitleRow(
                          title: Text(l.incidentTypeAccident, style: t.titleLarge),
                          trailing: inc.hasInjuries ? const _InjuriesBadge() : StatusBadge(inc.status.def(l)),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(inc.locationLabel, style: t.bodyLarge),
                        const SizedBox(height: AppSpacing.sm),
                        Wrap(spacing: AppSpacing.lg, runSpacing: AppSpacing.xs, children: [
                          _Meta(icon: Icons.near_me_outlined, text: l.distanceFromUnit(inc.distanceKm.toStringAsFixed(1))),
                          _Meta(icon: Icons.schedule, text: elapsedLabel(l, inc.reportedAt)),
                        ]),
                      ]),
                    );
                  },
                ),
              );
            },
          ),
        ),
      ]),
    );
  }
}

class _InjuriesBadge extends StatelessWidget {
  const _InjuriesBadge();

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.xs),
      decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(AppRadius.pill)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        const Icon(Icons.personal_injury, color: AppColors.surface, size: AppSizes.icon),
        const SizedBox(width: AppSpacing.xs),
        Text(l.injuriesBadge, style: Theme.of(context).textTheme.labelLarge?.copyWith(color: AppColors.surface)),
      ]),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: AppSizes.icon, color: AppColors.police),
        const SizedBox(width: AppSpacing.xs),
        Text(text, style: Theme.of(context).textTheme.bodyMedium),
      ]);
}

/// «تفاصيل البلاغ»: map, description, photos, reporter, unit, and status actions.
class IncidentDetailsScreen extends ConsumerStatefulWidget {
  const IncidentDetailsScreen({super.key, required this.incidentId});
  final String incidentId;

  @override
  ConsumerState<IncidentDetailsScreen> createState() => _IncidentDetailsScreenState();
}

class _IncidentDetailsScreenState extends ConsumerState<IncidentDetailsScreen> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action, String success) async {
    final l = AppLocalizations.of(context);
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      invalidatePoliceData(ref);
      if (mounted) showToast(context, success);
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e), kind: ToastKind.error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _close() async {
    final l = AppLocalizations.of(context);
    final note = await showTextInputDialog(
      context,
      title: l.closeIncident,
      label: l.closeNote,
      confirmLabel: l.closeIncident,
      maxLines: 4,
      validator: (v) => (v ?? '').trim().isEmpty ? l.closeNoteRequired : null,
    );
    if (note == null || !mounted) return;
    await _run(() => ref.read(repositoriesProvider).incidents.close(widget.incidentId, note), l.incidentClosedToast);
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final tiles = ref.watch(mapTilesEnabledProvider);
    final status = ref.watch(incomingIncidentProvider(widget.incidentId)).asData?.value.status;
    return Scaffold(
      appBar: AppBar(title: Text(l.incidentDetailsTitle)),
      // The status action stays pinned at the bottom: one tap, no scrolling (spec §2.1).
      bottomNavigationBar: status == null || status == IncidentStatus.closed
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: status == IncidentStatus.newReport
                    ? AppButton(
                        label: l.startProcessing,
                        icon: Icons.play_arrow,
                        loading: _busy,
                        onPressed: () => _run(() => ref.read(repositoriesProvider).incidents.startProcessing(widget.incidentId), l.incidentStarted),
                      )
                    : AppButton(label: l.closeIncident, icon: Icons.task_alt, loading: _busy, onPressed: _close),
              ),
            ),
      body: AsyncValueView<IncomingIncident>(
        value: ref.watch(incomingIncidentProvider(widget.incidentId)),
        onRetry: () => ref.invalidate(incomingIncidentProvider(widget.incidentId)),
        data: (inc) {
          final point = LatLng(inc.location.lat, inc.location.lng);
          return ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
            TitleRow(title: Text(inc.incidentNo, style: t.headlineSmall, textDirection: TextDirection.ltr), trailing: StatusBadge(inc.status.def(l))),
            const SizedBox(height: AppSpacing.md),
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.card),
              child: SizedBox(
                height: AppSizes.mapHeight * 0.7,
                child: Directionality(
                  textDirection: TextDirection.ltr,
                  child: FlutterMap(
                    options: MapOptions(initialCenter: point, initialZoom: 15),
                    children: [
                      if (tiles)
                        TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', userAgentPackageName: 'ly.gov.traffic.police')
                      else
                        const ColoredBox(color: AppColors.bg),
                      MarkerLayer(markers: [
                        Marker(
                          point: point,
                          width: AppSizes.iconXl,
                          height: AppSizes.iconXl,
                          alignment: Alignment.topCenter,
                          child: Icon(Icons.location_on, color: AppColors.danger, size: AppSizes.iconXl, semanticLabel: inc.locationLabel),
                        ),
                      ]),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            AppButton(
              label: l.openInMaps,
              icon: Icons.map_outlined,
              variant: AppButtonVariant.secondary,
              onPressed: () => ref.read(mapsLauncherProvider).open(inc.location, label: inc.locationLabel),
            ),
            const SizedBox(height: AppSpacing.lg),
            if (inc.hasInjuries) ...[const Align(alignment: AlignmentDirectional.centerStart, child: _InjuriesBadge()), const SizedBox(height: AppSpacing.md)],
            AppCard(
              title: l.incidentDescription,
              child: Text(inc.description, style: t.bodyLarge),
            ),
            const SizedBox(height: AppSpacing.md),
            AppCard(
              child: Column(children: [
                InfoRow(label: l.location, value: inc.locationLabel),
                InfoRow(label: l.dateTime, value: '${Fmt(l).dateTime(inc.reportedAt)}\n${elapsedLabel(l, inc.reportedAt)}'),
                InfoRow(label: l.distanceLabel, value: l.distanceFromUnit(inc.distanceKm.toStringAsFixed(1))),
                InfoRow(label: l.reporter, value: '${inc.reporterName}\n${inc.reporterPhone}'),
                InfoRow(label: l.assignedUnit, value: inc.assignedUnit ?? l.notAssigned),
                if (inc.closeNote != null) InfoRow(label: l.closeNote, value: inc.closeNote!),
              ]),
            ),
            if (inc.photos.isNotEmpty) ...[
              SectionTitle(l.photosTitle),
              Wrap(spacing: AppSpacing.sm, runSpacing: AppSpacing.sm, children: [
                for (var i = 0; i < inc.photos.length; i++) _PhotoTile(bytes: inc.photos[i], label: l.photoN('${i + 1}')),
              ]),
            ],
          ]);
        },
      ),
    );
  }
}

/// Photo thumbnail; tapping shows it enlarged.
class _PhotoTile extends StatelessWidget {
  const _PhotoTile({required this.bytes, required this.label});
  final Uint8List bytes;
  final String label;

  Widget _image(double size) => bytes.isEmpty
      ? Container(
          width: size,
          height: size,
          color: AppColors.bg,
          child: Icon(Icons.image_outlined, color: AppColors.police, size: size / 3),
        )
      : Image.memory(
          bytes,
          width: size,
          height: size,
          fit: BoxFit.cover,
        );

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: label,
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.field),
          onTap: () => showDialog<void>(
            context: context,
            builder: (ctx) => Dialog(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: AppIconButton(icon: Icons.close, label: AppLocalizations.of(ctx).commonClose, onPressed: () => Navigator.of(ctx).pop()),
                ),
                Padding(padding: const EdgeInsets.all(AppSpacing.md), child: _image(AppSizes.qr * 1.4)),
              ]),
            ),
          ),
          child: ClipRRect(borderRadius: BorderRadius.circular(AppRadius.field), child: _image(AppSizes.avatar)),
        ),
      );
}
