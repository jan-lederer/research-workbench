import 'dart:convert';
import 'dart:typed_data' show BytesBuilder;

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/library_controller.dart';
import '../../core/theme.dart';
import '../../widgets/common.dart';

class InterchangeView extends StatefulWidget {
  const InterchangeView({super.key, required this.controller});
  final LibraryController controller;
  @override
  State<InterchangeView> createState() => _InterchangeViewState();
}

class _InterchangeViewState extends State<InterchangeView> {
  final input = TextEditingController(), output = TextEditingController();
  String importFormat = 'csl_json', exportFormat = 'snapshot';
  bool busy = false;
  String? result;
  List<String> warnings = [];
  @override
  void dispose() {
    input.dispose();
    output.dispose();
    super.dispose();
  }

  Future<void> pick() async {
    try {
      final file = await FilePicker.pickFile(
        type: FileType.custom,
        allowedExtensions: ['json', 'ris'],
      );
      if (file == null || !mounted) return;
      const limit = 10 * 1024 * 1024;
      if ((file.lengthSync() ?? 0) > limit) {
        throw StateError('Import limit is 10 MiB.');
      }
      final content = BytesBuilder(copy: false);
      await for (final chunk in file.readAsByteStream()) {
        if (content.length + chunk.length > limit) {
          throw StateError('Import limit is 10 MiB.');
        }
        content.add(chunk);
      }
      if (!mounted) return;
      input.text = utf8.decode(content.takeBytes());
      setState(() {
        if (file.extension?.toLowerCase() == 'ris') importFormat = 'ris';
      });
    } catch (error) {
      if (mounted) reportError(context, error);
    }
  }

  Future<void> importLibrary() async {
    if (importFormat == 'snapshot') {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Restore this snapshot?'),
          content: const Text(
            'Restoring requires an empty library and includes references, collections, knowledge and tasks.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Restore'),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
    }
    if (!mounted) return;
    setState(() {
      busy = true;
      result = null;
      warnings = [];
    });
    try {
      final messages = await widget.controller.importLibrary(
        input.text,
        importFormat,
      );
      if (mounted) {
        setState(() {
          warnings = messages;
          result = importFormat == 'snapshot'
              ? 'Library restored.'
              : 'References imported.';
        });
      }
    } catch (error) {
      if (mounted) reportError(context, error);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> exportLibrary() async {
    setState(() {
      busy = true;
      warnings = [];
      result = null;
      output.clear();
    });
    try {
      final report = await widget.controller.exportLibrary(exportFormat);
      if (mounted) {
        setState(() {
          output.text = report['text'] as String;
          warnings = (report['warnings'] as List).cast<String>();
        });
      }
    } catch (error) {
      if (mounted) reportError(context, error);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> saveFile() async {
    try {
      final extension = exportFormat == 'ris'
          ? 'ris'
          : exportFormat == 'text'
          ? 'txt'
          : 'json';
      final saved = await FilePicker.saveFile(
        dialogTitle: 'Save library export',
        fileName:
            'research-workbench-${exportFormat == 'snapshot' ? 'snapshot' : 'references'}.$extension',
        type: FileType.custom,
        allowedExtensions: [extension],
        mimeType: extension == 'json' ? 'application/json' : 'text/plain',
        bytes: Uint8List.fromList(utf8.encode(output.text)),
      );
      if (saved != null && mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Export saved.')));
      }
    } catch (error) {
      if (mounted) reportError(context, error);
    }
  }

  Widget formats(
    String label,
    String selected,
    ValueChanged<String?> onChange, {
    bool exporting = false,
  }) => DropdownButtonFormField<String>(
    initialValue: selected,
    decoration: InputDecoration(labelText: label),
    isExpanded: true,
    onChanged: busy ? null : onChange,
    items: [
      const DropdownMenuItem(value: 'csl_json', child: Text('CSL JSON')),
      const DropdownMenuItem(value: 'ris', child: Text('RIS')),
      const DropdownMenuItem(
        value: 'snapshot',
        child: Text('Full library snapshot'),
      ),
      if (exporting)
        const DropdownMenuItem(
          value: 'text',
          child: Text('Plain bibliography (basic)'),
        ),
    ],
  );
  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 45),
    children: [
      const Text(
        'Take your research\nwith you.',
        style: TextStyle(
          fontSize: 30,
          fontWeight: FontWeight.w600,
          height: 1.2,
          letterSpacing: -1,
        ),
      ),
      const SizedBox(height: 14),
      const Text(
        'Import sources or move a full library between your desktop and phone with a snapshot. Each device has its own local library.',
        style: TextStyle(color: muted, height: 1.7),
      ),
      const SizedBox(height: 25),
      if (busy) const LinearProgressIndicator(minHeight: 2),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(21),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Bring sources in',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 20),
              formats(
                'Import format',
                importFormat,
                (value) => setState(() => importFormat = value!),
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: busy ? null : pick,
                icon: const Icon(Icons.folder_open_outlined),
                label: const Text('Choose a file'),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: input,
                minLines: 5,
                maxLines: 9,
                decoration: const InputDecoration(
                  labelText: 'Import content',
                  hintText: 'Or paste your JSON or RIS here…',
                ),
              ),
              const SizedBox(height: 20),
              FilledButton.icon(
                onPressed: busy ? null : importLibrary,
                icon: const Icon(Icons.download_rounded, size: 18),
                label: Text(
                  importFormat == 'snapshot'
                      ? 'Restore snapshot'
                      : 'Import references',
                ),
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 10),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(21),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Keep a copy',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 14),
              const Text(
                'Snapshots include metadata, collections, notes, tasks and trash. Managed attachments and sync are not implemented.',
                style: TextStyle(fontSize: 12, height: 1.7, color: muted),
              ),
              const SizedBox(height: 20),
              formats(
                'Export format',
                exportFormat,
                (value) => setState(() {
                  exportFormat = value!;
                  output.clear();
                }),
                exporting: true,
              ),
              const SizedBox(height: 18),
              FilledButton.icon(
                onPressed: busy ? null : exportLibrary,
                icon: const Icon(Icons.upload_rounded, size: 18),
                label: const Text('Generate export'),
              ),
              if (output.text.isNotEmpty) ...[
                const SizedBox(height: 20),
                TextField(
                  controller: output,
                  readOnly: true,
                  minLines: 4,
                  maxLines: 8,
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 11),
                  decoration: const InputDecoration(
                    labelText: 'Export content',
                  ),
                ),
                const SizedBox(height: 13),
                Wrap(
                  spacing: 12,
                  children: [
                    OutlinedButton.icon(
                      onPressed: saveFile,
                      icon: const Icon(Icons.save_outlined),
                      label: const Text('Save file'),
                    ),
                    TextButton.icon(
                      onPressed: () async {
                        await Clipboard.setData(
                          ClipboardData(text: output.text),
                        );
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Export copied.')),
                          );
                        }
                      },
                      icon: const Icon(Icons.copy, size: 17),
                      label: const Text('Copy'),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
      if (result != null)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 18),
          child: Text(result!, style: const TextStyle(color: cyan)),
        ),
      ...warnings.map(
        (warning) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Text(
            warning,
            style: const TextStyle(
              color: Color(0xffd6c5a4),
              height: 1.7,
              fontSize: 12,
            ),
          ),
        ),
      ),
    ],
  );
}
