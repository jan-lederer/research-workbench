import 'package:flutter/material.dart';

import '../../core/library_controller.dart';
import '../../core/models.dart';
import '../../core/theme.dart';
import '../../widgets/common.dart';
import '../../widgets/record_editor.dart';

class TasksView extends StatelessWidget {
  const TasksView({super.key, required this.controller});
  final LibraryController controller;
  Future<void> toggle(BuildContext context, Json task) async {
    try {
      await controller.save('save_task', {
        ...task,
        'status': task['status'] == 'done' ? 'todo' : 'done',
      });
    } catch (error) {
      if (context.mounted) reportError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 100),
    children: [
      const Text(
        'Make progress.',
        style: TextStyle(
          fontSize: 30,
          fontWeight: FontWeight.w600,
          letterSpacing: -1,
        ),
      ),
      const SizedBox(height: 12),
      const Text(
        'A clear next step for every research thread.',
        style: TextStyle(color: muted, height: 1.7),
      ),
      const SizedBox(height: 26),
      if (controller.snapshot.tasks.isEmpty)
        const BlankState(
          title: 'Start with one next step',
          description: 'Plan your reading, writing and source checks. Your tasks stay with your library.',
        ),
      for (final status in [
        ('todo', 'To do', muted),
        ('doing', 'In progress', violet),
        ('done', 'Done', Color(0xff7be1c1)),
      ])
        if (controller.snapshot.tasks.any(
          (task) => task['status'] == status.$1,
        )) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 15),
            child: Row(
              children: [
                Icon(Icons.circle, color: status.$3, size: 8),
                const SizedBox(width: 9),
                Text(
                  status.$2,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                const Spacer(),
                Text(
                  '${controller.snapshot.tasks.where((task) => task['status'] == status.$1).length}',
                  style: const TextStyle(color: muted),
                ),
              ],
            ),
          ),
          ...controller.snapshot.tasks
              .where((task) => task['status'] == status.$1)
              .map(
                (task) => Card(
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 17,
                      vertical: 12,
                    ),
                    leading: IconButton(
                      tooltip: task['status'] == 'done'
                          ? 'Reopen task'
                          : 'Complete task',
                      onPressed: () => toggle(context, task),
                      icon: Icon(
                        task['status'] == 'done'
                            ? Icons.check_circle
                            : Icons.radio_button_unchecked,
                        color: status.$3,
                      ),
                    ),
                    title: Text(
                      recordTitle(task),
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        height: 1.5,
                      ),
                    ),
                    subtitle: Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          MiniTag(
                            'Priority ${task['priority']}',
                            color: (task['priority'] as int) >= 2
                                ? const Color(0xffe5bd96)
                                : muted,
                          ),
                          if (task['dueDate'] != null)
                            MiniTag(task['dueDate'] as String, color: muted),
                        ],
                      ),
                    ),
                    onTap: () =>
                        editRecord(context, controller, RecordKind.task, task),
                  ),
                ),
              ),
        ],
    ],
  );
}
