import 'package:material_ui/material_ui.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';

/// Default map centre (Tripoli) until the citizen's location is known.
const _defaultCenter = LatLng(32.8872, 13.1913);
const _maxPhotos = 5;

class IncidentDraft {
  const IncidentDraft({this.step = 0, this.location = _defaultCenter, this.description = '', this.injuries = false, this.photos = const [], this.submitting = false, this.incidentNo});
  final int step;
  final LatLng location;
  final String description;
  final bool injuries;
  final List<PickedFile> photos;
  final bool submitting;
  final String? incidentNo;

  IncidentDraft copyWith({int? step, LatLng? location, String? description, bool? injuries, List<PickedFile>? photos, bool? submitting, String? incidentNo}) =>
      IncidentDraft(
        step: step ?? this.step,
        location: location ?? this.location,
        description: description ?? this.description,
        injuries: injuries ?? this.injuries,
        photos: photos ?? this.photos,
        submitting: submitting ?? this.submitting,
        incidentNo: incidentNo ?? this.incidentNo,
      );
}

/// Incident-report draft, kept across the three steps.
class IncidentController extends Notifier<IncidentDraft> {
  @override
  IncidentDraft build() => const IncidentDraft();

  void moveTo(LatLng p) => state = state.copyWith(location: p);
  void setDescription(String d) => state = state.copyWith(description: d);
  void setInjuries(bool v) => state = state.copyWith(injuries: v);
  void goTo(int s) => state = state.copyWith(step: s);
  void removePhoto(int i) => state = state.copyWith(photos: [...state.photos]..removeAt(i));

  Future<void> addPhoto() async {
    if (state.photos.length >= _maxPhotos) return;
    final p = await ref.read(filePickerProvider).pick(camera: true);
    if (p != null) state = state.copyWith(photos: [...state.photos, p]);
  }

  Future<void> submit() async {
    if (state.submitting) return;
    state = state.copyWith(submitting: true);
    try {
      final no = await ref.read(repositoriesProvider).incidents.report(IncidentReport(
            location: GeoPoint(state.location.latitude, state.location.longitude),
            description: state.description.trim(),
            hasInjuries: state.injuries,
            photos: state.photos,
          ));
      state = state.copyWith(incidentNo: no, submitting: false);
    } catch (_) {
      state = state.copyWith(submitting: false);
      rethrow;
    }
  }
}

final incidentProvider = NotifierProvider.autoDispose<IncidentController, IncidentDraft>(IncidentController.new);

/// «الإبلاغ عن حادث»: location (draggable pin + «موقعي الحالي») → details → review with
/// a red emergency banner → confirmation with the report number (spec §1.3).
class IncidentReportScreen extends ConsumerStatefulWidget {
  const IncidentReportScreen({super.key});

  @override
  ConsumerState<IncidentReportScreen> createState() => _IncidentReportScreenState();
}

class _IncidentReportScreenState extends ConsumerState<IncidentReportScreen> {
  final _detailsForm = GlobalKey<FormState>();
  final _map = MapController();
  late final _description = TextEditingController(text: ref.read(incidentProvider).description);
  bool _locating = false;

  IncidentController get _c => ref.read(incidentProvider.notifier);

  @override
  void dispose() {
    _description.dispose();
    super.dispose();
  }

  Future<void> _myLocation() async {
    final l = AppLocalizations.of(context);
    setState(() => _locating = true);
    try {
      final p = await ref.read(locationServiceProvider).current();
      if (p == null) {
        if (mounted) showToast(context, l.systemErrorBody, kind: ToastKind.warning);
        return;
      }
      final ll = LatLng(p.lat, p.lng);
      _c.moveTo(ll);
      _map.move(ll, 15);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _next(IncidentDraft d) async {
    final l = AppLocalizations.of(context);
    if (d.step == 1 && !(_detailsForm.currentState?.validate() ?? false)) return;
    if (d.step < 2) {
      _c.goTo(d.step + 1);
      return;
    }
    try {
      await _c.submit();
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e), kind: ToastKind.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final d = ref.watch(incidentProvider);
    if (d.incidentNo != null) return _Done(incidentNo: d.incidentNo!);

    final body = switch (d.step) {
      0 => _LocationStep(draft: d, map: _map, tilesEnabled: ref.watch(mapTilesEnabledProvider), locating: _locating, onMyLocation: _myLocation, onMove: _c.moveTo),
      1 => _DetailsStep(draft: d, formKey: _detailsForm, description: _description, controller: _c),
      _ => _ReviewStep(draft: d),
    };
    return PopScope(
      canPop: d.step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _c.goTo(d.step - 1);
      },
      child: Scaffold(
        appBar: AppBar(title: Text(l.incidentTitle)),
        body: SafeArea(
          child: Column(children: [
            WizardStepper(steps: [l.incStepLocation, l.incStepDetails, l.incStepReview], current: d.step, onBack: () => _c.goTo(d.step - 1)),
            Expanded(child: body),
            Padding(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: AppButton(
                label: d.step == 2 ? l.sendReport : l.commonNext,
                icon: d.step == 2 ? Icons.send : null,
                variant: d.step == 2 ? AppButtonVariant.danger : AppButtonVariant.primary,
                loading: d.submitting,
                onPressed: () => _next(d),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _LocationStep extends StatelessWidget {
  const _LocationStep({required this.draft, required this.map, required this.tilesEnabled, required this.locating, required this.onMyLocation, required this.onMove});
  final IncidentDraft draft;
  final MapController map;
  final bool tilesEnabled;
  final bool locating;
  final VoidCallback onMyLocation;
  final ValueChanged<LatLng> onMove;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        Text(l.mapHint, style: Theme.of(context).textTheme.bodyMedium),
        const SizedBox(height: AppSpacing.md),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: SizedBox(
            height: AppSizes.mapHeight,
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: FlutterMap(
                mapController: map,
                options: MapOptions(
                  initialCenter: draft.location,
                  initialZoom: 14,
                  onTap: (_, latLng) => onMove(latLng),
                ),
                children: [
                  if (tilesEnabled)
                    TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', userAgentPackageName: 'ly.gov.traffic.citizen')
                  else
                    const ColoredBox(color: AppColors.bg),
                  MarkerLayer(markers: [
                    Marker(
                      point: draft.location,
                      width: AppSizes.iconXl,
                      height: AppSizes.iconXl,
                      alignment: Alignment.topCenter,
                      child: _DraggablePin(map: map, position: draft.location, onMove: onMove, label: l.locationPin),
                    ),
                  ]),
                  if (tilesEnabled) const SimpleAttributionWidget(source: Text('OpenStreetMap')),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        AppButton(label: l.myLocation, icon: Icons.my_location, variant: AppButtonVariant.secondary, loading: locating, onPressed: onMyLocation),
        const SizedBox(height: AppSpacing.sm),
        // The numbers get their own LTR text so "lat, lng" keeps its order inside the RTL line.
        Row(children: [
          Text('${l.coordinates}: ', style: Theme.of(context).textTheme.bodySmall),
          Text(
            '${draft.location.latitude.toStringAsFixed(5)}, ${draft.location.longitude.toStringAsFixed(5)}',
            style: Theme.of(context).textTheme.bodySmall,
            textDirection: TextDirection.ltr,
          ),
        ]),
      ],
    );
  }
}

/// Map pin that follows the finger; the map camera converts screen offsets to coordinates.
class _DraggablePin extends StatelessWidget {
  const _DraggablePin({required this.map, required this.position, required this.onMove, required this.label});
  final MapController map;
  final LatLng position;
  final ValueChanged<LatLng> onMove;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onPanUpdate: (details) {
          final camera = map.camera;
          final screen = camera.latLngToScreenOffset(position) + details.delta;
          onMove(camera.screenOffsetToLatLng(screen));
        },
        child: const Icon(Icons.location_on, color: AppColors.danger, size: AppSizes.iconXl),
      ),
    );
  }
}

class _DetailsStep extends StatelessWidget {
  const _DetailsStep({required this.draft, required this.formKey, required this.description, required this.controller});
  final IncidentDraft draft;
  final GlobalKey<FormState> formKey;
  final TextEditingController description;
  final IncidentController controller;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final t = Theme.of(context).textTheme;
    return Form(
      key: formKey,
      autovalidateMode: AutovalidateMode.onUnfocus,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          AppTextField(label: l.incidentDescription, controller: description, validator: v.description, maxLines: 5, onChanged: controller.setDescription),
          const SizedBox(height: AppSpacing.lg),
          AppCard(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
            child: SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(l.hasInjuries, style: t.titleMedium),
              value: draft.injuries,
              onChanged: controller.setInjuries,
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          Text('${l.attachPhotos} • ${l.commonOptional}', style: t.titleMedium),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              for (var i = 0; i < draft.photos.length; i++)
                Stack(children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(AppRadius.field),
                    child: SizedBox.square(
                      dimension: AppSizes.avatar,
                      child: Image.memory(draft.photos[i].bytes, fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => const ColoredBox(color: AppColors.bg, child: Icon(Icons.image_outlined, color: AppColors.textMuted))),
                    ),
                  ),
                  PositionedDirectional(
                    top: 0,
                    end: 0,
                    child: Material(
                      color: AppColors.surface,
                      shape: const CircleBorder(),
                      child: AppIconButton(icon: Icons.close, label: l.removePhoto('${i + 1}'), onPressed: () => controller.removePhoto(i)),
                    ),
                  ),
                ]),
              if (draft.photos.length < _maxPhotos)
                SizedBox.square(
                  dimension: AppSizes.avatar,
                  child: OutlinedButton(
                    onPressed: controller.addPhoto,
                    style: OutlinedButton.styleFrom(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.field)),
                      side: const BorderSide(color: AppColors.border),
                    ),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.add_a_photo_outlined, color: AppColors.primary),
                      Text(l.addPhoto, style: t.labelSmall, textAlign: TextAlign.center),
                    ]),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ReviewStep extends ConsumerWidget {
  const _ReviewStep({required this.draft});
  final IncidentDraft draft;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final emergency = ref.watch(settingsProvider).asData?.value.emergencyNumber;
    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        AppBanner(
          tone: Tone.danger,
          icon: Icons.emergency_outlined,
          message: l.emergencyBanner,
          action: AppButton(
            label: l.callEmergency(emergency ?? ''),
            icon: Icons.phone,
            variant: AppButtonVariant.danger,
            onPressed: emergency == null ? null : () => ref.read(dialerServiceProvider).call(emergency),
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        AppCard(
          title: l.reviewTitle,
          child: Column(children: [
            InfoRow(label: l.coordinates, value: '${draft.location.latitude.toStringAsFixed(5)}, ${draft.location.longitude.toStringAsFixed(5)}', ltrValue: true),
            InfoRow(label: l.incidentDescription, value: draft.description),
            InfoRow(label: l.hasInjuries, value: draft.injuries ? l.commonYes : l.commonNo),
            InfoRow(label: l.attachPhotos, value: l.photosCount('${draft.photos.length}')),
          ]),
        ),
      ],
    );
  }
}

class _Done extends StatelessWidget {
  const _Done({required this.incidentNo});
  final String incidentNo;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.incidentTitle), automaticallyImplyLeading: false),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.xl),
        children: [
          const SizedBox(height: AppSpacing.xxl),
          const Icon(Icons.check_circle, color: AppColors.success, size: AppSizes.iconXl),
          const SizedBox(height: AppSpacing.lg),
          Semantics(header: true, child: Text(l.incidentSentTitle, style: t.headlineSmall, textAlign: TextAlign.center)),
          const SizedBox(height: AppSpacing.sm),
          Text(l.incidentSentBody, style: t.bodyLarge, textAlign: TextAlign.center),
          const SizedBox(height: AppSpacing.xl),
          AppCard(child: Column(children: [
            Text(l.incidentNo, style: t.bodySmall),
            SelectableText(incidentNo, style: t.headlineSmall, textDirection: TextDirection.ltr),
          ])),
          const SizedBox(height: AppSpacing.xl),
          AppButton(label: l.backHome, onPressed: () => context.go('/home')),
        ],
      ),
    );
  }
}
