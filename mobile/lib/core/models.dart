import 'dart:convert';

import 'package:uuid/uuid.dart';

typedef Json = Map<String, dynamic>;
Json copyJson(Json value) => jsonDecode(jsonEncode(value)) as Json;
List<Json> records(dynamic values) => (values as List? ?? [])
    .map((item) => Map<String, dynamic>.from(item as Map))
    .toList();
String recordTitle(Json record) => record['title']?.toString() ?? '';
String authorLabel(Json reference) =>
    records(reference['creators'])
        .where((person) => person['role'] == 'author')
        .map(
          (person) => (person['literal'] as String? ?? '').isNotEmpty
              ? person['literal'] as String
              : [
                  person['given'],
                  person['family'],
                ].where((part) => part != null && part != '').join(' '),
        )
        .join(', ');

class LibrarySnapshot {
  const LibrarySnapshot({
    this.references = const [],
    this.collections = const [],
    this.knowledge = const [],
    this.tasks = const [],
  });
  factory LibrarySnapshot.fromJson(Json value) => LibrarySnapshot(
    references: records(value['references']),
    collections: records(value['collections']),
    knowledge: records(value['knowledge']),
    tasks: records(value['tasks']),
  );
  final List<Json> references, collections, knowledge, tasks;
  List<Json> get activeReferences =>
      references.where((r) => r['trashed'] != true).toList();
}

Json newReference() => {
  'id': const Uuid().v4(),
  'revision': 0,
  'itemType': 'article-journal',
  'title': '',
  'creators': <Json>[],
  'year': null,
  'doi': '',
  'url': '',
  'abstractText': '',
  'tags': <String>[],
  'collectionIds': <String>[],
  'fields': <String, dynamic>{},
  'trashed': false,
};
Json newCollection() => {
  'id': const Uuid().v4(),
  'revision': 0,
  'name': '',
  'parentId': null,
};
Json newKnowledge() => {
  'id': const Uuid().v4(),
  'revision': 0,
  'referenceId': null,
  'kind': 'note',
  'title': '',
  'text': '',
  'locator': '',
  'collectionIds': <String>[],
};
Json newTask() => {
  'id': const Uuid().v4(),
  'revision': 0,
  'referenceId': null,
  'title': '',
  'taskType': 'read',
  'dueDate': null,
  'priority': 1,
  'status': 'todo',
};

const creatorRoles = [
  'author',
  'editor',
  'translator',
  'composer',
  'director',
  'illustrator',
  'interviewer',
  'recipient',
  'reviewed-author',
  'collection-editor',
  'container-author',
  'original-author',
];
const referenceTypes = [
  'article-journal',
  'article-magazine',
  'article-newspaper',
  'bill',
  'book',
  'broadcast',
  'chapter',
  'classic',
  'collection',
  'dataset',
  'document',
  'entry',
  'entry-dictionary',
  'entry-encyclopedia',
  'event',
  'figure',
  'graphic',
  'hearing',
  'interview',
  'legal_case',
  'legislation',
  'manuscript',
  'map',
  'motion_picture',
  'musical_score',
  'pamphlet',
  'paper-conference',
  'patent',
  'performance',
  'periodical',
  'personal_communication',
  'post',
  'post-weblog',
  'regulation',
  'report',
  'review',
  'review-book',
  'software',
  'song',
  'speech',
  'standard',
  'thesis',
  'treaty',
  'webpage',
];
