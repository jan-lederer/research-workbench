import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:research_workbench_mobile/app.dart';
import 'package:research_workbench_mobile/core/library_controller.dart';
import 'package:research_workbench_mobile/core/native_library.dart';

import 'native_library_test.dart' show nativeLibraryPath;

Future<void> settleNative(WidgetTester tester) async {
  // Native isolate replies need real event-loop time between fake-clock pumps.
  for (var step = 0; step < 8; step++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 40)),
    );
    await tester.pump(const Duration(milliseconds: 20));
  }
  await tester.pumpAndSettle();
}

void main() {
  Future<(NativeLibrary, Directory)> open(WidgetTester tester) async {
    final directory = Directory.systemTemp.createTempSync(
      'research-mobile-ui-',
    );
    final library = (await tester.runAsync(
      () => NativeLibrary.open(
        '${directory.path}/library.sqlite3',
        libraryPath: nativeLibraryPath(),
      ),
    ))!;
    addTearDown(() async {
      library.close();
      await directory.delete(recursive: true);
    });
    await tester.pumpWidget(
      RepaintBoundary(
        key: const ValueKey('app-preview'),
        child: ResearchApp(controller: LibraryController(library)),
      ),
    );
    await settleNative(tester);
    return (library, directory);
  }

  testWidgets('phone workflow saves a reference through the real Rust core', (
    tester,
  ) async {
    final (library, _) = await open(tester);
    expect(find.text('Your library.\nOne orbit.'), findsOneWidget);
    await tester.tap(find.text('New reference'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Title'),
      'Phone research source',
    );
    await tester.pump();
    await tester.tap(find.widgetWithText(TextButton, 'Save'));
    await settleNative(tester);
    await tester.drag(find.byType(ListView).first, const Offset(0, -500));
    await tester.pumpAndSettle();
    expect(find.text('Phone research source'), findsOneWidget);
    final snapshot =
        await tester.runAsync(() => library.command('library_snapshot')) as Map;
    expect(snapshot['references'].single['title'], 'Phone research source');
    expect(tester.takeException(), isNull);
  });
  testWidgets('phone editors prevent accidental loss of unsaved data', (
    tester,
  ) async {
    await open(tester);
    await tester.tap(find.text('New reference'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Title'),
      'Unsaved idea',
    );
    await tester.pump();
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('Discard unsaved edits?'), findsOneWidget);
    await tester.tap(find.text('Keep editing'));
    await tester.pumpAndSettle();
    expect(find.text('Unsaved idea'), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Discard'));
    await tester.pumpAndSettle();
    expect(find.text('Your library.\nOne orbit.'), findsOneWidget);
  });
  testWidgets(
    'phone navigation supports knowledge, task and transfer screens without overflow',
    (tester) async {
      await tester.runAsync(() async {
        final fonts =
            '${File(Platform.resolvedExecutable).parent.parent.parent.path}/material_fonts';
        for (final font in [
          ('Roboto', 'Roboto-Regular.ttf'),
          ('Ahem', 'Roboto-Regular.ttf'),
          ('MaterialIcons', 'MaterialIcons-Regular.otf'),
        ]) {
          final data = await File('$fonts/${font.$2}').readAsBytes();
          final loader = FontLoader(font.$1)
            ..addFont(Future.value(ByteData.sublistView(data)));
          await loader.load();
        }
      });
      tester.view.physicalSize = const Size(430, 932);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await open(tester);
      for (final destination in ['Knowledge', 'Tasks', 'Transfer', 'Library']) {
        await tester.tap(find.text(destination).last);
        await settleNative(tester);
        expect(tester.takeException(), isNull);
      }
      final boundary = tester.renderObject<RenderRepaintBoundary>(
        find.byKey(const ValueKey('app-preview')),
      );
      await tester.runAsync(() async {
        final image = await boundary.toImage();
        final bytes = (await image.toByteData(format: ui.ImageByteFormat.png))!;
        final file = File('../artifacts/previews/flutter-android.png');
        await file.parent.create(recursive: true);
        await file.writeAsBytes(bytes.buffer.asUint8List());
        image.dispose();
      });
    },
  );
}
