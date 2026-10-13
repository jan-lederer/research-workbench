import 'package:flutter/material.dart';

import '../../core/library_controller.dart';
import '../../core/models.dart';
import '../../core/theme.dart';
import '../../widgets/common.dart';
import '../../widgets/record_editor.dart';

class KnowledgeView extends StatelessWidget {
  const KnowledgeView({super.key, required this.controller});
  final LibraryController controller;
  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 100),
    children: [
      const Text(
        'Connect the ideas.',
        style: TextStyle(
          fontSize: 30,
          fontWeight: FontWeight.w600,
          letterSpacing: -1,
        ),
      ),
      const SizedBox(height: 12),
      const Text(
        'Keep the words that matter. Make room for your own.',
        style: TextStyle(color: muted, height: 1.7),
      ),
      const SizedBox(height: 26),
      if (controller.snapshot.knowledge.isEmpty)
        const BlankState(
          title: 'A place for understanding',
          description: 'Capture notes, quotations, summaries and ideas. Link them to the sources behind them.',
        ),
      ...controller.snapshot.knowledge.map(
        (item) => Card(
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: () =>
                editRecord(context, controller, RecordKind.knowledge, item),
            child: Padding(
              padding: const EdgeInsets.all(21),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  MiniTag(item['kind'] as String),
                  const SizedBox(height: 18),
                  Text(
                    recordTitle(item),
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    item['text'] as String,
                    maxLines: 7,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: muted, height: 1.8),
                  ),
                  if (item['locator'] != '') ...[
                    const SizedBox(height: 16),
                    Text(
                      item['locator'] as String,
                      style: const TextStyle(color: cyan, fontSize: 12),
                    ),
                  ],
                  if (item['referenceId'] != null) ...[
                    const Divider(height: 30),
                    Text(
                      controller.snapshot.references
                              .where(
                                (reference) =>
                                    reference['id'] == item['referenceId'],
                              )
                              .map(recordTitle)
                              .firstOrNull ??
                          'Source unavailable',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: muted, fontSize: 12),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    ],
  );
}
