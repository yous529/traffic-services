import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

/// Renders the four mandatory data states of spec §0.9-1 for an [AsyncValue]:
/// loading → skeleton, error → offline/error view with retry, empty → empty view,
/// otherwise [data].
class AsyncValueView<T> extends StatelessWidget {
  const AsyncValueView({
    super.key,
    required this.value,
    required this.data,
    required this.onRetry,
    this.isEmpty,
    this.empty,
    this.loading,
  });

  final AsyncValue<T> value;
  final Widget Function(T data) data;
  final VoidCallback onRetry;
  final bool Function(T data)? isEmpty;
  final Widget? empty;
  final Widget? loading;

  @override
  Widget build(BuildContext context) {
    return value.when(
      skipLoadingOnRefresh: false,
      loading: () => loading ?? const SkeletonList(),
      error: (e, _) => FailureView(error: e, onRetry: onRetry),
      data: (d) => (isEmpty?.call(d) ?? false) ? (empty ?? const EmptyView()) : data(d),
    );
  }
}
