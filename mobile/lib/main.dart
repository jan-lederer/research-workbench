import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import 'app.dart';
import 'core/library_controller.dart';
import 'core/native_library.dart';
import 'core/theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks([
      'Lucide icons',
    ], await rootBundle.loadString('assets/LUCIDE-LICENSE.txt'));
  });
  runApp(const _Bootstrap());
}

class _Bootstrap extends StatefulWidget {
  const _Bootstrap();
  @override
  State<_Bootstrap> createState() => _BootstrapState();
}

class _BootstrapState extends State<_Bootstrap> {
  late Future<LibraryController> ready = open();
  Future<LibraryController> open() async {
    final directory = await getApplicationSupportDirectory();
    final native = await NativeLibrary.open(
      '${directory.path}/library.sqlite3',
    );
    return LibraryController(native);
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: ready,
    builder: (context, state) {
      if (state.hasData) return ResearchApp(controller: state.data!);
      return MaterialApp(
        theme: researchTheme(),
        debugShowCheckedModeBanner: false,
        home: Scaffold(
          body: SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Image.asset('assets/app-icon.png', width: 72, height: 72),
                    const SizedBox(height: 26),
                    const Text(
                      'Research Workbench',
                      style: TextStyle(
                        fontSize: 23,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 15),
                    if (!state.hasError)
                      const CircularProgressIndicator()
                    else ...[
                      const Text(
                        'Cannot open your local library.',
                        style: TextStyle(color: muted),
                      ),
                      const SizedBox(height: 12),
                      SelectableText(
                        state.error.toString(),
                        style: const TextStyle(fontSize: 12, color: muted),
                      ),
                      const SizedBox(height: 22),
                      FilledButton(
                        onPressed: () => setState(() => ready = open()),
                        child: const Text('Retry'),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}
