import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/library_controller.dart';
import '../../core/models.dart';
import '../../core/theme.dart';
import '../../widgets/common.dart';
import '../../widgets/record_editor.dart';

class LibraryView extends StatefulWidget {
  const LibraryView({super.key, required this.controller});
  final LibraryController controller;
  @override
  State<LibraryView> createState() => _LibraryViewState();
}

class _LibraryViewState extends State<LibraryView> {
  String search = '', scope = 'all';
  String? collectionId, tag, error;
  List<Json> items = [];
  bool loading = true;
  int queryVersion = 0;
  Timer? debounce;
  @override
  void initState() {
    super.initState();
    widget.controller.addListener(load);
    unawaited(load());
  }

  @override
  void dispose() {
    debounce?.cancel();
    widget.controller.removeListener(load);
    super.dispose();
  }

  Future<void> load() async {
    final version = ++queryVersion;
    if (mounted) setState(() => loading = true);
    try {
      final data = await widget.controller.references(
        text: search,
        collectionId: collectionId,
        tag: tag,
        trashed: scope == 'trash',
      );
      if (!mounted || version != queryVersion) return;
      setState(() {
        items = data;
        error = null;
      });
    } catch (failure) {
      if (mounted && version == queryVersion) {
        setState(() => error = failure.toString());
      }
    } finally {
      if (mounted && version == queryVersion) setState(() => loading = false);
    }
  }

  Future<void> sample() async {
    try {
      await widget.controller.importLibrary(
        await rootBundle.loadString('assets/example.csl.json'),
        'csl_json',
      );
    } catch (error) {
      if (mounted) reportError(context, error);
    }
  }

  Future<void> toggleTrash(Json reference) async {
    try {
      await widget.controller.save('save_reference', {
        ...reference,
        'trashed': reference['trashed'] != true,
      });
    } catch (error) {
      if (mounted) reportError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final snapshot = widget.controller.snapshot;
    final duplicateIds = widget.controller.duplicates
        .expand((ids) => ids)
        .toSet();
    final visible = scope == 'duplicates'
        ? items.where((item) => duplicateIds.contains(item['id'])).toList()
        : items;
    final tags =
        snapshot.activeReferences
            .expand((reference) => (reference['tags'] as List).cast<String>())
            .toSet()
            .toList()
          ..sort();
    if (tag != null && !tags.contains(tag)) tags.add(tag!);
    return RefreshIndicator(
      onRefresh: widget.controller.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 6, 20, 100),
        children: [
          const Text(
            'Your library.\nOne orbit.',
            style: TextStyle(
              fontSize: 34,
              fontWeight: FontWeight.w600,
              height: 1.12,
              letterSpacing: -1.2,
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'Every source behind your next idea.',
            style: TextStyle(color: muted, height: 1.6),
          ),
          const SizedBox(height: 25),
          Row(
            children: [
              _Stat(
                snapshot.activeReferences.length,
                'Sources',
                Icons.menu_book_outlined,
                cyan,
              ),
              const SizedBox(width: 10),
              _Stat(
                snapshot.knowledge.length,
                'Ideas',
                Icons.layers_outlined,
                violet,
              ),
              const SizedBox(width: 10),
              _Stat(
                snapshot.tasks.where((task) => task['status'] != 'done').length,
                'Open tasks',
                Icons.checklist_rounded,
                const Color(0xff7be1c1),
              ),
            ],
          ),
          const SizedBox(height: 24),
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search your library…',
              prefixIcon: Icon(Icons.search, size: 21),
            ),
            onChanged: (value) {
              search = value;
              debounce?.cancel();
              debounce = Timer(const Duration(milliseconds: 220), load);
            },
          ),
          const SizedBox(height: 14),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final filter in [
                  ('all', 'All sources'),
                  ('duplicates', 'Duplicates'),
                  ('trash', 'Trash'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      label: Text(filter.$2),
                      selected: scope == filter.$1,
                      onSelected: (_) {
                        setState(() => scope = filter.$1);
                        unawaited(load());
                      },
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: collectionId,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    labelText: 'Collection',
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                  ),
                  items: [
                    const DropdownMenuItem<String>(
                      value: null,
                      child: Text('All collections'),
                    ),
                    ...snapshot.collections.map(
                      (item) => DropdownMenuItem(
                        value: item['id'] as String,
                        child: Text(
                          item['name'] as String,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                  ],
                  onChanged: (value) {
                    collectionId = value;
                    unawaited(load());
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: tag,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    labelText: 'Tag',
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                  ),
                  items: [
                    const DropdownMenuItem<String>(
                      value: null,
                      child: Text('All tags'),
                    ),
                    ...tags.map(
                      (tag) => DropdownMenuItem(
                        value: tag,
                        child: Text(tag, overflow: TextOverflow.ellipsis),
                      ),
                    ),
                  ],
                  onChanged: (value) {
                    tag = value;
                    unawaited(load());
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          Row(
            children: [
              Text(
                '${visible.length} references',
                style: const TextStyle(color: muted, fontSize: 12),
              ),
              const Spacer(),
              TextButton.icon(
                onPressed: () => editRecord(
                  context,
                  widget.controller,
                  RecordKind.collection,
                  newCollection(),
                ),
                icon: const Icon(Icons.create_new_folder_outlined, size: 17),
                label: const Text('Collection'),
              ),
            ],
          ),
          if (scope == 'duplicates')
            const Padding(
              padding: EdgeInsets.only(bottom: 15),
              child: Text(
                'Candidates share a DOI, or a title and year. Review before moving extras to trash.',
                style: TextStyle(color: muted, fontSize: 12, height: 1.6),
              ),
            ),
          if (error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 15),
              child: Text(
                error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          if (loading) const LinearProgressIndicator(minHeight: 2),
          if (visible.isEmpty && !loading)
            BlankState(
              title: 'Space for your next discovery',
              description:
                  'Add a source, import your library, or adjust your filters.',
              action: snapshot.references.isEmpty
                  ? OutlinedButton.icon(
                      onPressed: sample,
                      icon: const Icon(Icons.auto_awesome_outlined),
                      label: const Text('Try fictional sample references'),
                    )
                  : null,
            ),
          ...visible.map(
            (reference) => Card(
              child: InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => editRecord(
                  context,
                  widget.controller,
                  RecordKind.reference,
                  reference,
                ),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(9),
                            decoration: BoxDecoration(
                              color: cyan.withValues(alpha: .07),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Icon(
                              reference['itemType'] == 'book'
                                  ? Icons.menu_book_outlined
                                  : Icons.description_outlined,
                              color: cyan,
                              size: 19,
                            ),
                          ),
                          const Spacer(),
                          Text(
                            reference['year']?.toString() ?? '—',
                            style: const TextStyle(fontSize: 12, color: muted),
                          ),
                          PopupMenuButton<String>(
                            tooltip: 'Reference actions',
                            onSelected: (_) => toggleTrash(reference),
                            itemBuilder: (_) => [
                              PopupMenuItem(
                                value: 'trash',
                                child: Text(
                                  reference['trashed'] == true
                                      ? 'Restore reference'
                                      : 'Move to trash',
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Text(
                        recordTitle(reference),
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                          height: 1.5,
                        ),
                      ),
                      const SizedBox(height: 9),
                      Text(
                        authorLabel(reference).isEmpty
                            ? 'No author'
                            : authorLabel(reference),
                        style: const TextStyle(color: muted, fontSize: 12),
                      ),
                      if ((reference['tags'] as List).isNotEmpty) ...[
                        const SizedBox(height: 14),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: (reference['tags'] as List)
                              .take(4)
                              .map((tag) => MiniTag(tag.toString()))
                              .toList(),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
          if (snapshot.collections.isNotEmpty) ...[
            const SizedBox(height: 22),
            const Text(
              'MANAGE COLLECTIONS',
              style: TextStyle(color: muted, fontSize: 10, letterSpacing: 1.6),
            ),
            const SizedBox(height: 10),
            ...snapshot.collections.map(
              (collection) => ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(
                  Icons.folder_outlined,
                  color: muted,
                  size: 20,
                ),
                title: Text(collection['name'] as String),
                trailing: const Icon(Icons.chevron_right, color: muted),
                onTap: () => editRecord(
                  context,
                  widget.controller,
                  RecordKind.collection,
                  collection,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.value, this.label, this.icon, this.color);
  final int value;
  final String label;
  final IconData icon;
  final Color color;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Color(0xff19243a), panel]),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xff253147)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(height: 16),
          Text(
            '$value',
            style: const TextStyle(fontSize: 25, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 3),
          Text(label, style: const TextStyle(fontSize: 10, color: muted)),
        ],
      ),
    ),
  );
}
