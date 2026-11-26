import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../app/async_value_view.dart';
import 'law_providers.dart';

/// «قوانين المرور»: search, topic filter and the list of articles.
class LawsScreen extends ConsumerStatefulWidget {
  const LawsScreen({super.key});

  @override
  ConsumerState<LawsScreen> createState() => _LawsScreenState();
}

class _LawsScreenState extends ConsumerState<LawsScreen> {
  final _search = TextEditingController();
  String _query = '';
  String? _topic;
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final q = (query: _query, topic: _topic);
    final topics = ref.watch(lawTopicsProvider).asData?.value ?? const <String>[];
    return Scaffold(
      appBar: AppBar(title: Text(l.lawsTitle)),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, AppSpacing.sm),
          child: TextField(
            controller: _search,
            decoration: InputDecoration(hintText: l.lawsSearch, prefixIcon: const Icon(Icons.search)),
            onChanged: (v) {
              _debounce?.cancel();
              _debounce = Timer(const Duration(milliseconds: 300), () => setState(() => _query = v));
            },
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
          child: Row(children: [
            ChoiceChip(label: Text(l.filterAll), selected: _topic == null, onSelected: (_) => setState(() => _topic = null)),
            for (final topic in topics) ...[
              const SizedBox(width: AppSpacing.sm),
              ChoiceChip(label: Text(f.topic(topic)), selected: _topic == topic, onSelected: (_) => setState(() => _topic = topic)),
            ],
          ]),
        ),
        Expanded(
          child: AsyncValueView<List<LawArticle>>(
            value: ref.watch(lawsProvider(q)),
            onRetry: () => ref.invalidate(lawsProvider(q)),
            isEmpty: (list) => list.isEmpty,
            empty: EmptyView(icon: Icons.search_off, message: l.lawsEmpty),
            data: (list) => ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.lg),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
              itemBuilder: (_, i) {
                final a = list[i];
                return AppCard(
                  onTap: () => context.push('/laws/${a.id}'),
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(l.articleLabel('${a.number}'), style: t.bodySmall),
                        Text(a.title, style: t.titleMedium),
                        Text(f.topic(a.topic), style: t.bodySmall),
                      ]),
                    ),
                    Text(f.money(a.fine), style: t.titleMedium?.copyWith(color: AppColors.primary)),
                  ]),
                );
              },
            ),
          ),
        ),
      ]),
    );
  }
}

class LawDetailsScreen extends ConsumerWidget {
  const LawDetailsScreen({super.key, required this.lawId});
  final String lawId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.lawsTitle)),
      body: AsyncValueView<LawArticle>(
        value: ref.watch(lawProvider(lawId)),
        onRetry: () => ref.invalidate(lawProvider(lawId)),
        data: (a) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            Semantics(header: true, child: Text(l.articleLabel('${a.number}'), style: t.headlineSmall)),
            const SizedBox(height: AppSpacing.xs),
            Text(a.title, style: t.titleLarge),
            Text(f.topic(a.topic), style: t.bodySmall),
            const SizedBox(height: AppSpacing.lg),
            AppCard(title: l.articleText, child: Text(a.text, style: t.bodyLarge)),
            const SizedBox(height: AppSpacing.md),
            AppCard(
              child: Row(children: [
                const Icon(Icons.payments_outlined, color: AppColors.primary),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: Text(l.fine, style: t.titleMedium)),
                Text(f.money(a.fine), style: t.headlineSmall),
              ]),
            ),
          ],
        ),
      ),
    );
  }
}
