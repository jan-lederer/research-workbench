import 'dart:async';

import 'package:flutter/material.dart';

import 'core/library_controller.dart';
import 'core/models.dart';
import 'core/theme.dart';
import 'features/library/library_view.dart';
import 'features/knowledge/knowledge_view.dart';
import 'features/tasks/tasks_view.dart';
import 'features/interchange/interchange_view.dart';
import 'widgets/record_editor.dart';

class ResearchApp extends StatelessWidget {
  const ResearchApp({super.key, required this.controller});
  final LibraryController controller;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Research Workbench',
    debugShowCheckedModeBanner: false,
    theme: researchTheme(),
    home: ResearchHome(controller: controller),
  );
}

class ResearchHome extends StatefulWidget {
  const ResearchHome({super.key, required this.controller});
  final LibraryController controller;
  @override
  State<ResearchHome> createState() => _ResearchHomeState();
}

class _ResearchHomeState extends State<ResearchHome> {
  int index = 0;
  @override
  void initState() {
    super.initState();
    unawaited(widget.controller.refresh().catchError((Object error) {}));
  }

  @override
  void dispose() {
    widget.controller.dispose();
    super.dispose();
  }

  void create() {
    final (kind, record) = switch (index) {
      0 => (RecordKind.reference, newReference()),
      1 => (RecordKind.knowledge, newKnowledge()),
      _ => (RecordKind.task, newTask()),
    };
    unawaited(editRecord(context, widget.controller, kind, record));
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: widget.controller,
    builder: (context, _) => Scaffold(
      appBar: AppBar(
        titleSpacing: 20,
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.asset('assets/app-icon.png', width: 34, height: 34),
            ),
            const SizedBox(width: 11),
            const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Research',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                ),
                Text(
                  'WORKBENCH',
                  style: TextStyle(
                    fontSize: 8,
                    letterSpacing: 2.3,
                    color: muted,
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'About Research Workbench',
            icon: const Icon(Icons.shield_outlined, size: 20, color: muted),
            onPressed: () => showAboutDialog(
              context: context,
              applicationName: 'Research Workbench',
              applicationVersion: '0.1.0',
              applicationIcon: Image.asset(
                'assets/app-icon.png',
                width: 48,
                height: 48,
              ),
              applicationLegalese: 'Your library stays on this device.\nOrbit icon by Lucide, ISC license.',
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            if (widget.controller.error != null)
              MaterialBanner(
                content: Text(widget.controller.error!),
                actions: [
                  TextButton(
                    onPressed: () => widget.controller.refresh().catchError(
                      (Object error) {},
                    ),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            Expanded(
              child: widget.controller.loading
                  ? const Center(child: CircularProgressIndicator())
                  : switch (index) {
                      0 => LibraryView(controller: widget.controller),
                      1 => KnowledgeView(controller: widget.controller),
                      2 => TasksView(controller: widget.controller),
                      _ => InterchangeView(controller: widget.controller),
                    },
            ),
          ],
        ),
      ),
      floatingActionButton: index < 3
          ? FloatingActionButton.extended(
              onPressed: widget.controller.loading ? null : create,
              icon: const Icon(Icons.add),
              label: Text(switch (index) {
                0 => 'New reference',
                1 => 'New knowledge',
                _ => 'New task',
              }),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (value) => setState(() => index = value),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book),
            label: 'Library',
          ),
          NavigationDestination(
            icon: Icon(Icons.layers_outlined),
            selectedIcon: Icon(Icons.layers),
            label: 'Knowledge',
          ),
          NavigationDestination(
            icon: Icon(Icons.checklist_outlined),
            selectedIcon: Icon(Icons.checklist),
            label: 'Tasks',
          ),
          NavigationDestination(
            icon: Icon(Icons.swap_horiz_rounded),
            label: 'Transfer',
          ),
        ],
      ),
    ),
  );
}
