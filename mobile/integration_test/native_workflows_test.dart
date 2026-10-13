import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:path_provider/path_provider.dart';
import 'package:research_workbench_mobile/core/models.dart';
import 'package:research_workbench_mobile/core/native_library.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Android packages and executes the Rust core offline', (
    tester,
  ) async {
    final support = await getApplicationSupportDirectory();
    final directory = await Directory(
      '${support.path}/integration-${DateTime.now().microsecondsSinceEpoch}',
    ).create();
    final library = await NativeLibrary.open(
      '${directory.path}/library.sqlite3',
    );
    try {
      final reference = newReference()
        ..['title'] = 'Android native persistence';
      await library.command('save_reference', {'item': reference});
      final snapshot = await library.command('library_snapshot') as Map;
      expect(snapshot['references'].single['title'], reference['title']);
      final report = await library.command('export_references', {
        'ids': <String>[],
        'format': 'snapshot',
      }) as Map;
      expect(report['text'], contains('Android native persistence'));
    } finally {
      library.close();
      await directory.delete(recursive: true);
    }
  });
}
