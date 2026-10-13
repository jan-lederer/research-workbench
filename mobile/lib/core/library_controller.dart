import 'package:flutter/foundation.dart';

import 'library_api.dart';
import 'models.dart';

class LibraryController extends ChangeNotifier {
  LibraryController(this.api);
  final LibraryApi api;
  LibrarySnapshot snapshot = const LibrarySnapshot();
  List<List<String>> duplicates = [];
  bool loading = true;
  String? error;
  bool _closed = false;

  Future<void> refresh() async {
    try {
      final data = await api.command('library_snapshot');
      final groups = await api.command('find_duplicates') as List;
      snapshot = LibrarySnapshot.fromJson(
        Map<String, dynamic>.from(data as Map),
      );
      duplicates = groups
          .map((group) => (group as List).cast<String>())
          .toList();
      error = null;
    } catch (failure) {
      error = failure.toString();
      rethrow;
    } finally {
      loading = false;
      if (!_closed) notifyListeners();
    }
  }

  Future<List<Json>> references({
    String text = '',
    String? collectionId,
    String? tag,
    bool trashed = false,
  }) async => records(
    await api.command('list_references', {
      'query': {
        'text': text,
        'collectionId': collectionId,
        'tag': tag,
        'trashed': trashed,
      },
    }),
  );

  Future<Json> save(String command, Json record) async {
    final result = Map<String, dynamic>.from(
      await api.command(command, {'item': record}) as Map,
    );
    await refresh();
    return result;
  }

  Future<List<String>> importLibrary(String text, String format) async {
    if (format == 'snapshot') {
      await api.command('restore_snapshot', {'text': text});
      await refresh();
      return [];
    }
    final report = await api.command('import_references', {
      'text': text,
      'format': format,
    }) as Map;
    await refresh();
    return (report['warnings'] as List).cast<String>();
  }

  Future<Json> exportLibrary(String format) async => Map<String, dynamic>.from(
    await api.command('export_references', {
      'ids': <String>[],
      'format': format,
    }) as Map,
  );

  @override
  void dispose() {
    _closed = true;
    api.close();
    super.dispose();
  }
}
