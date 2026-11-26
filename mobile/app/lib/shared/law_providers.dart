import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../app/providers.dart';

/// Traffic-law data, shared by the citizen and police flavours.

final lawTopicsProvider = FutureProvider<List<String>>((ref) => ref.watch(repositoriesProvider).laws.topics());

typedef LawQuery = ({String query, String? topic});

final lawsProvider = FutureProvider.family<List<LawArticle>, LawQuery>(
    (ref, q) => ref.watch(repositoriesProvider).laws.articles(query: q.query, topic: q.topic));

final lawProvider = FutureProvider.family<LawArticle, String>((ref, id) => ref.watch(repositoriesProvider).laws.get(id));
