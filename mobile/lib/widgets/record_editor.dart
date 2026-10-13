import 'package:flutter/material.dart';

import '../core/library_controller.dart';
import '../core/models.dart';
import '../core/theme.dart';

enum RecordKind { reference, collection, knowledge, task }

class RecordEditor extends StatefulWidget {
  const RecordEditor({
    super.key,
    required this.controller,
    required this.kind,
    required this.record,
  });
  final LibraryController controller;
  final RecordKind kind;
  final Json record;
  @override
  State<RecordEditor> createState() => _RecordEditorState();
}

class _RecordEditorState extends State<RecordEditor> {
  final form = GlobalKey<FormState>();
  late final Json draft = copyJson(widget.record);
  bool dirty = false, saving = false;
  String? error;
  String get title => switch (widget.kind) {
    RecordKind.reference => 'Reference',
    RecordKind.collection => 'Collection',
    RecordKind.knowledge => 'Knowledge item',
    RecordKind.task => 'Research task',
  };
  void change(String key, dynamic value) => setState(() {
    draft[key] = value;
    dirty = true;
  });

  Widget field(
    String label,
    String key, {
    bool required = false,
    int lines = 1,
    bool numeric = false,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: TextFormField(
      initialValue: draft[key]?.toString() ?? '',
      decoration: InputDecoration(labelText: label),
      minLines: lines,
      maxLines: lines == 1 ? 1 : lines + 3,
      keyboardType: numeric
          ? const TextInputType.numberWithOptions(signed: true)
          : lines > 1
          ? TextInputType.multiline
          : TextInputType.text,
      validator: (value) {
        if (required && (value == null || value.trim().isEmpty)) {
          return '$label is required';
        }
        if (numeric &&
            (value ?? '').trim().isNotEmpty &&
            int.tryParse(value!.trim()) == null) {
          return 'Enter a valid number';
        }
        return null;
      },
      onChanged: (value) =>
          change(key, numeric ? int.tryParse(value.trim()) : value),
    ),
  );

  Widget choice(String label, String key, List<String> values) {
    final current = draft[key]?.toString();
    final options = {...values, ?current}.toList();
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: DropdownButtonFormField<String>(
        initialValue: current,
        isExpanded: true,
        decoration: InputDecoration(labelText: label),
        items: options
            .map(
              (value) => DropdownMenuItem(
                value: value,
                child: Text(value.replaceAll('-', ' ')),
              ),
            )
            .toList(),
        onChanged: (value) =>
            change(key, key == 'priority' ? int.parse(value!) : value),
      ),
    );
  }

  Widget linkedReference() {
    final records = widget.controller.snapshot.references;
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: DropdownButtonFormField<String>(
        initialValue: draft['referenceId'] as String?,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Source reference'),
        items: [
          const DropdownMenuItem<String>(
            value: null,
            child: Text('Standalone / project'),
          ),
          ...records.map(
            (reference) => DropdownMenuItem(
              value: reference['id'] as String,
              child: Text(
                recordTitle(reference),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ],
        onChanged: (value) => change('referenceId', value),
      ),
    );
  }

  Widget categories() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Collections / categories',
        style: TextStyle(color: muted, fontSize: 12),
      ),
      const SizedBox(height: 8),
      if (widget.controller.snapshot.collections.isEmpty)
        const Padding(
          padding: EdgeInsets.only(bottom: 16),
          child: Text(
            'Create a collection from the library menu.',
            style: TextStyle(color: muted),
          ),
        ),
      ...widget.controller.snapshot.collections.map(
        (collection) => CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(
            collection['name'] as String,
            style: const TextStyle(fontSize: 14),
          ),
          value: (draft['collectionIds'] as List).contains(collection['id']),
          onChanged: (checked) {
            final ids = List<String>.from(draft['collectionIds'] as List);
            if (checked == true) {
              ids.add(collection['id'] as String);
            } else {
              ids.remove(collection['id']);
            }
            change('collectionIds', ids);
          },
        ),
      ),
      const SizedBox(height: 12),
    ],
  );

  Widget creators() {
    final people = draft['creators'] as List;
    return Column(
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Creators',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
            TextButton.icon(
              onPressed: () => setState(() {
                people.add({
                  'given': '',
                  'family': '',
                  'literal': '',
                  'role': 'author',
                  'fields': <String, dynamic>{},
                });
                dirty = true;
              }),
              icon: const Icon(Icons.add, size: 17),
              label: const Text('Add creator'),
            ),
          ],
        ),
        ...people.asMap().entries.map((entry) {
          final person = entry.value as Map;
          return Card(
            key: ObjectKey(person),
            child: Padding(
              padding: const EdgeInsets.all(15),
              child: Column(
                children: [
                  Row(
                    children: [
                      Text(
                        'Creator ${entry.key + 1}',
                        style: const TextStyle(color: muted),
                      ),
                      const Spacer(),
                      IconButton(
                        tooltip: 'Remove creator',
                        onPressed: () => setState(() {
                          people.removeAt(entry.key);
                          dirty = true;
                        }),
                        icon: const Icon(Icons.close, size: 18),
                      ),
                    ],
                  ),
                  for (final item in [
                    ('Given name', 'given'),
                    ('Family name', 'family'),
                    ('Organization', 'literal'),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: TextFormField(
                        initialValue: person[item.$2]?.toString() ?? '',
                        decoration: InputDecoration(labelText: item.$1),
                        onChanged: (value) {
                          person[item.$2] = value;
                          setState(() => dirty = true);
                        },
                      ),
                    ),
                  DropdownButtonFormField<String>(
                    initialValue: person['role'] as String,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Role'),
                    items: creatorRoles
                        .map(
                          (role) =>
                              DropdownMenuItem(value: role, child: Text(role)),
                        )
                        .toList(),
                    onChanged: (role) {
                      person['role'] = role;
                      setState(() => dirty = true);
                    },
                  ),
                ],
              ),
            ),
          );
        }),
        const SizedBox(height: 18),
      ],
    );
  }

  List<Widget> fields() => switch (widget.kind) {
    RecordKind.reference => [
      field('Title', 'title', required: true),
      choice('Reference type', 'itemType', referenceTypes),
      field('Year', 'year', numeric: true),
      creators(),
      field('DOI', 'doi'),
      field('URL', 'url'),
      field('Abstract', 'abstractText', lines: 4),
      TextFormField(
        initialValue: (draft['tags'] as List).join(', '),
        decoration: const InputDecoration(
          labelText: 'Tags',
          hintText: 'Separate with commas',
        ),
        onChanged: (value) => change(
          'tags',
          value
              .split(',')
              .map((tag) => tag.trim())
              .where((tag) => tag.isNotEmpty)
              .toSet()
              .toList(),
        ),
      ),
      const SizedBox(height: 22),
      categories(),
      const Text(
        'Additional imported metadata stays with this reference.',
        style: TextStyle(fontSize: 12, color: muted),
      ),
    ],
    RecordKind.collection => [
      field('Collection name', 'name', required: true),
      DropdownButtonFormField<String>(
        initialValue: draft['parentId'] as String?,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Parent collection'),
        items: [
          const DropdownMenuItem<String>(value: null, child: Text('Top level')),
          ...widget.controller.snapshot.collections
              .where((item) => item['id'] != draft['id'])
              .map(
                (item) => DropdownMenuItem(
                  value: item['id'] as String,
                  child: Text(item['name'] as String),
                ),
              ),
        ],
        onChanged: (value) => change('parentId', value),
      ),
    ],
    RecordKind.knowledge => [
      field('Title', 'title', required: true),
      choice('Kind', 'kind', [
        'note',
        'quotation',
        'paraphrase',
        'summary',
        'comment',
        'idea',
      ]),
      linkedReference(),
      field('Text', 'text', required: true, lines: 6),
      field('Page / locator', 'locator'),
      categories(),
    ],
    RecordKind.task => [
      field('Title', 'title', required: true),
      linkedReference(),
      field('Task type', 'taskType'),
      field('Due date', 'dueDate'),
      const Padding(
        padding: EdgeInsets.only(bottom: 18),
        child: Text(
          'Use YYYY-MM-DD, or leave empty.',
          style: TextStyle(color: muted, fontSize: 12),
        ),
      ),
      choice('Priority', 'priority', ['0', '1', '2', '3']),
      choice('Status', 'status', ['todo', 'doing', 'done']),
    ],
  };

  Future<void> save() async {
    if (!form.currentState!.validate()) return;
    setState(() {
      saving = true;
      error = null;
    });
    try {
      if (widget.kind == RecordKind.task && draft['dueDate'] == '') {
        draft['dueDate'] = null;
      }
      final command = switch (widget.kind) {
        RecordKind.reference => 'save_reference',
        RecordKind.collection => 'save_collection',
        RecordKind.knowledge => 'save_knowledge',
        RecordKind.task => 'save_task',
      };
      await widget.controller.save(command, draft);
      if (mounted) {
        setState(() {
          dirty = false;
          saving = false;
        });
        await WidgetsBinding.instance.endOfFrame;
        if (mounted) Navigator.of(context).pop();
      }
    } catch (failure) {
      if (mounted) setState(() => error = failure.toString());
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !dirty && !saving,
    onPopInvokedWithResult: (didPop, result) async {
      if (didPop || saving) return;
      final discard = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Discard unsaved edits?'),
          content: const Text(
            'Your changes have not been saved to your library.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Keep editing'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Discard'),
            ),
          ],
        ),
      );
      if (discard == true && mounted) {
        setState(() => dirty = false);
        await WidgetsBinding.instance.endOfFrame;
        if (context.mounted) Navigator.pop(context);
      }
    },
    child: Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          TextButton(
            onPressed: saving ? null : save,
            child: Text(saving ? 'Saving…' : 'Save'),
          ),
        ],
      ),
      body: SafeArea(
        child: Form(
          key: form,
          child: ListView(
            padding: const EdgeInsets.all(22),
            children: [
              if (error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: Text(
                    error!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
              ...fields(),
              const SizedBox(height: 30),
              FilledButton.icon(
                onPressed: saving ? null : save,
                icon: saving
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.check, size: 18),
                label: Text('Save ${title.toLowerCase()}'),
              ),
              const SizedBox(height: 28),
            ],
          ),
        ),
      ),
    ),
  );
}

Future<void> editRecord(
  BuildContext context,
  LibraryController controller,
  RecordKind kind,
  Json record,
) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (context) =>
        RecordEditor(controller: controller, kind: kind, record: record),
  ),
);
