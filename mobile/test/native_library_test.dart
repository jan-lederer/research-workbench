import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:research_workbench_mobile/core/library_api.dart';
import 'package:research_workbench_mobile/core/models.dart';
import 'package:research_workbench_mobile/core/native_library.dart';

String nativeLibraryPath() =>
    Platform.environment['RESEARCH_NATIVE_TEST_LIBRARY'] ??
    '${Directory.current.parent.path}/target/debug/libresearch_mobile.so';

void main() {
  late Directory directory;
  late NativeLibrary library;
  setUp(() async {
    directory = await Directory.systemTemp.createTemp('research-dart-native-');
    library = await NativeLibrary.open(
      '${directory.path}/library.sqlite3',
      libraryPath: nativeLibraryPath(),
    );
  });
  tearDown(() async {
    library.close();
    await directory.delete(recursive: true);
  });

  test('Dart FFI persists Unicode and unknown creator metadata, rejects stale edits', () async {
    final reference = newReference()..['title'] = 'García — sources and ideas';
    reference['creators'] = [
      {
        'given': 'Ana',
        'family': 'García',
        'literal': '',
        'role': 'author',
        'fields': {'suffix': 'PhD'},
      },
    ];
    reference['fields'] = {
      'custom-source-field': {'original': true},
    };
    final saved = Map<String, dynamic>.from(
      await library.command('save_reference', {'item': reference}) as Map,
    );
    expect(saved['revision'], 1);
    expect(saved['creators'][0]['fields']['suffix'], 'PhD');
    await expectLater(
      library.command('save_reference', {'item': reference}),
      throwsA(isA<LibraryException>()),
    );
    final edited = copyJson(saved)..['title'] = 'Updated source';
    await library.command('save_reference', {'item': edited});
    library.close();
    library = await NativeLibrary.open(
      '${directory.path}/library.sqlite3',
      libraryPath: nativeLibraryPath(),
    );
    final snapshot = await library.command('library_snapshot') as Map;
    expect(snapshot['references'][0]['title'], 'Updated source');
    expect(
      snapshot['references'][0]['fields']['custom-source-field']['original'],
      true,
    );
  });

  test(
    'mobile uses Rust atomic import and metadata/knowledge search',
    () async {
      final reference = newReference()..['title'] = 'Research methods';
      final saved =
          await library.command('save_reference', {'item': reference}) as Map;
      final note = newKnowledge()
        ..addAll({
          'title': 'A linked insight',
          'text': 'orbital discovery',
          'referenceId': saved['id'],
        });
      await library.command('save_knowledge', {'item': note});
      final matches = await library.command('list_references', {
        'query': {'text': 'orbital'},
      }) as List;
      expect(matches.single['id'], saved['id']);
      await expectLater(
        library.command('import_references', {
          'format': 'csl_json',
          'text': jsonEncode([
            {'type': 'book', 'title': 'Must roll back'},
            {'type': 'book', 'title': ''},
          ]),
        }),
        throwsA(isA<LibraryException>()),
      );
      expect(
        (await library.command('library_snapshot') as Map)['references'],
        hasLength(1),
      );
    },
  );

  test('snapshot restores collections, tasks, notes and trash into another database', () async {
    final collection = newCollection()..['name'] = 'Research project';
    await library.command('save_collection', {'item': collection});
    final reference = newReference()
      ..addAll({
        'title': 'Offline source',
        'collectionIds': [collection['id']],
        'trashed': true,
      });
    await library.command('save_reference', {'item': reference});
    final note = newKnowledge()
      ..addAll({
        'title': 'Source note',
        'text': 'A quotation',
        'referenceId': reference['id'],
        'collectionIds': [collection['id']],
      });
    final task = newTask()
      ..addAll({
        'title': 'Read source',
        'referenceId': reference['id'],
        'dueDate': '2026-11-01',
      });
    await library.command('save_knowledge', {'item': note});
    await library.command('save_task', {'item': task});
    final report = await library.command('export_references', {
      'ids': <String>[],
      'format': 'snapshot',
    }) as Map;
    final restored = await NativeLibrary.open(
      '${directory.path}/restored.sqlite3',
      libraryPath: nativeLibraryPath(),
    );
    try {
      await restored.command('restore_snapshot', {'text': report['text']});
      final snapshot = await restored.command('library_snapshot') as Map;
      expect(snapshot['references'][0]['trashed'], true);
      expect(snapshot['knowledge'][0]['referenceId'], reference['id']);
      expect(snapshot['collections'][0]['id'], collection['id']);
      expect(snapshot['tasks'][0]['dueDate'], '2026-11-01');
      await expectLater(
        restored.command('restore_snapshot', {'text': report['text']}),
        throwsA(isA<LibraryException>()),
      );
    } finally {
      restored.close();
    }
  });
}
