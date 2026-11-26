import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;

/// Re-fetches [providers] whenever the screen is opened, so a detail screen never
/// shows data cached before the administration changed it.
class RefreshOnOpen extends ConsumerStatefulWidget {
  const RefreshOnOpen({super.key, required this.providers, required this.child});

  final List<ProviderOrFamily> providers;
  final Widget child;

  @override
  ConsumerState<RefreshOnOpen> createState() => _RefreshOnOpenState();
}

class _RefreshOnOpenState extends ConsumerState<RefreshOnOpen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      for (final p in widget.providers) {
        ref.invalidate(p);
      }
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
