import 'dart:io';

import 'package:flutter/services.dart';

Future<void> _loadFont(String family, List<String> paths) async {
  final loader = FontLoader(family);
  for (final p in paths) {
    loader.addFont(Future.value(ByteData.sublistView(File(p).readAsBytesSync())));
  }
  await loader.load();
}

/// Loads the real Arabic font and Material icons so screenshots look like the device.
Future<void> loadScreenshotFonts() async {
  const dir = '../packages/traffic_core/assets/fonts';
  await _loadFont('packages/traffic_core/IBMPlexSansArabic', [
    for (final w in ['Regular', 'Medium', 'SemiBold', 'Bold']) '$dir/IBMPlexSansArabic-$w.ttf',
  ]);
  final flutterRoot = Platform.environment['FLUTTER_ROOT'] ?? File(Platform.resolvedExecutable).parent.parent.parent.parent.parent.path;
  final icons = File('$flutterRoot/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (icons.existsSync()) await _loadFont('MaterialIcons', [icons.path]);
}
