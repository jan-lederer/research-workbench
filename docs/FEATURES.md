# Feature parity inventory

Baseline checked on 2026-10-13: Citavi 7 (official feature overview updated
2026-01-22) and Zotero 10.0.6. Scope is the union of first-party desktop features
and the integrations/services required by those features, on Windows, Linux and
macOS. Mobile clients and arbitrary third-party plugins are outside this desktop
baseline. Feature parity means equivalent observable behavior, not an identical
interface or access to a vendor's private infrastructure.

This is a discovery baseline, not a certified exhaustive specification. Each row
needs representative fixtures and comparison against the actual products before
it can be marked **parity verified**. Subfeatures must be split during each
milestone. No row currently meets the full parity verification gate.

Status: **partial** = a working subset; **planned** = not implemented.
The acceptance column describes the eventual target, not a claim about this build.

| ID | Capability | Baseline source | Status | Acceptance target |
|---|---|---|---|---|
| LIB-01 | Reference editing | Z1 | partial | Type-specific fields, ordered creators and Unicode round-trip |
| LIB-02 | Reference types and custom fields | C1, Z1 | partial | Every source type mapped without lost metadata |
| LIB-03 | Creator roles and organizations | Z1 | partial | Personal and institutional creators, reorder, authority lists |
| LIB-04 | Relationships | Z4 | planned | Related items and parent/contribution relationships survive export |
| LIB-05 | Collection hierarchy | Z2 | partial | Multiple memberships, nesting, move, rename and delete |
| LIB-06 | Tags | Z2 | partial | Batch tags, colors, automatic/manual tags and filtering |
| LIB-07 | Duplicate detection and merge | Z5 | partial | Explain candidates, choose fields, retain linked material |
| LIB-08 | Trash and restore | Z2 | partial | Restore items and collections; explicit permanent deletion |
| LIB-09 | Multiple projects/libraries | C1, Z6 | planned | Isolated libraries, transfer items, permissions |
| LIB-10 | Batch editing | Z10 | planned | Atomic multi-item updates with undo |
| LIB-11 | Undo and redo | Z10 | planned | Reversible edits and destructive operations |
| LIB-12 | Controlled vocabularies | C1 | planned | Authority merges propagate consistently |
| LIB-13 | Evaluation, covers, locations | C1 | partial | Covers, abstracts, contents, ratings and lending records |
| FIND-01 | Quick search | Z3 | partial | Fields, creators, notes, tags; consistent Unicode behavior |
| FIND-02 | Advanced search | Z3, Z10 | planned | Nested conditions, ranges, patterns and result levels |
| FIND-03 | Saved searches | Z3 | planned | Persistent live queries, editable criteria |
| FIND-04 | Full-text indexing | Z3 | planned | PDF, EPUB, HTML and text background indexing |
| FIND-05 | Cross-library selection | Z10 | planned | Multi-collection/library results with origin visible |
| FIND-06 | Sorting and configurable views | Z0, C1 | partial | Persistent columns, sorting, grouping and multiwindow editing |
| CAP-01 | Identifier lookup | Z1, C1 | planned | DOI, ISBN, PMID, PMCID, arXiv and ADS fixtures |
| CAP-02 | Browser capture | Z1 | planned | Chrome, Firefox, Edge, Safari; selectable results |
| CAP-03 | Website translators | Z1 | planned | Versioned adapters tested against publisher/catalog fixtures |
| CAP-04 | Snapshots | Z1 | planned | Offline pages, provenance and linked attachments |
| CAP-05 | Catalog search | C1 | planned | Search adapters, authenticated services and catalog discovery |
| CAP-06 | Institutional access | C1, Z0 | planned | OpenURL, proxies and subscribed resource access |
| CAP-07 | Full-text retrieval | Z1, Z10 | planned | Authorized PDF discovery/download with retries |
| CAP-08 | Metadata recognition | Z1 | planned | Parent creation from document metadata with review |
| CAP-09 | RSS/Atom feeds | Z7 | planned | Subscriptions, unread state and importing entries |
| CAP-10 | Name enrichment | C1 | planned | Document and reproduce legacy name/gender enrichment behavior |
| IO-01 | CSL-JSON interchange | Z8 | partial | Common metadata plus unknown fields retained |
| IO-02 | RIS interchange | C1, Z8 | partial | Validated records; unsupported tags reported/preserved |
| IO-03 | BibTeX/BibLaTeX | C1, Z8 | planned | Nested braces, macros, Unicode, keys and round-trip fixtures |
| IO-04 | Legacy formats and filters | C1, Z8 | planned | EndNote/tagged, database filters and Ovid |
| IO-05 | Tabular import/export | C1 | planned | CSV/TSV/spreadsheets with a mapping preview |
| IO-06 | Native migration | C1, Z8 | planned | Citavi and Zotero projects, notes, files and annotations |
| IO-07 | Service migration | C1, Z8 | planned | Zotero/Mendeley APIs, pagination and attachments |
| IO-08 | Portable backup/restore | Z0 | partial | Verified database and attachment backup, migration recovery |
| IO-09 | Reports and compilations | Z0, C1 | planned | Grouped references/knowledge, printable tasks and reports |
| FILE-01 | Attachment storage | Z1 | planned | Managed copies and links, relative paths, missing-file repair |
| FILE-02 | File renaming | Z10 | planned | Templates, Unicode names and collision handling |
| READ-01 | PDF reader | Z9 | planned | Tabs, navigation, search, zoom and persistent position |
| READ-02 | PDF annotation | Z9 | planned | Highlights, underlines, comments, area/image annotations |
| READ-03 | Annotation exchange | Z9 | planned | Import/export embedded annotations with locations retained |
| READ-04 | EPUB and snapshot readers | Z3, Z10 | planned | Stable anchors, positions, notes and indexing |
| READ-05 | Reflow and read aloud | Z10 | planned | Reading mode and accessible speech across platforms |
| READ-06 | PDF research actions | C1 | planned | Bibliography extraction, metadata writeback, tasks and abstract/category capture |
| KNOW-01 | Notes | Z11 | partial | Standalone/linked rich notes with embedded citations |
| KNOW-02 | Typed knowledge items | C1 | partial | Quotations, paraphrases, summaries, comments, ideas, images |
| KNOW-03 | Knowledge categories | C1 | partial | Hierarchy, cross-category membership and manual ordering |
| KNOW-04 | Annotation-to-note workflow | Z9 | planned | Source links and locators preserved in reusable notes |
| KNOW-05 | Outline and compilation | C1 | planned | Ordered categories/knowledge exported to a manuscript |
| KNOW-06 | Mind-map exchange | C1 | planned | Import hierarchical outlines from supported formats |
| TASK-01 | Reference/project tasks | C1 | partial | Typed tasks, due dates, importance, state and filtering |
| TASK-02 | Team assignment and lending | C1 | planned | Assignee permissions, borrowing/loan records and reports |
| TASK-03 | Book ordering | C1 | planned | Bookseller adapters and reviewable local order-email drafts |
| CITE-01 | Citation processing | Z12 | planned | CSL conformance: disambiguation, locale, locators, sorting |
| CITE-02 | Style management/editor | C1, Z12 | planned | Install, validate, preview and edit style definitions |
| CITE-03 | Quick copy/bibliography | Z12 | partial | Styled text/HTML/RTF output and clipboard/drag workflows |
| CITE-04 | Word integration | Z13, C1 | planned | Dynamic citations, refresh, bibliography and unlink |
| CITE-05 | LibreOffice integration | Z13 | planned | Same document lifecycle on all supported platforms |
| CITE-06 | Google Docs integration | Z13 | planned | Authenticated browser integration and document refresh |
| CITE-07 | LaTeX integration | C1 | planned | Citation keys, editor insertion and cited-item export |
| CITE-08 | Document conversion/recovery | C1, Z13 | planned | Legacy fields, embedded references, static conversion, RTF scan |
| SYNC-01 | Metadata sync | Z6 | planned | Offline changes, revisions, tombstones and conflict resolution |
| SYNC-02 | File sync | Z6 | planned | Hosted and WebDAV, selective/lazy transfer and integrity |
| TEAM-01 | Shared libraries | Z6 | planned | Public/private groups and enforced read/write permissions |
| TEAM-02 | Hosted and on-premises service | C1 | planned | Deployable service with authentication and administration |
| TEAM-03 | Web library/publications | Z0 | planned | Browser access and deliberate publication sharing |
| AI-01 | Research discovery/summaries | C1 | planned | Provider adapters, reviewed suggestions and source attribution |
| APP-01 | Cross-platform desktop | T1 | partial | Native builds and smoke tests on three operating systems |
| APP-02 | Accessibility/localization | Z0, C1 | partial | Keyboard/screen reader audit, high DPI, translated UI |
| APP-03 | Settings, diagnostics, statistics | C1 | planned | Portable preferences, project statistics, actionable errors |
| APP-04 | Updates and administration | C1 | planned | Signed updates/installers, enterprise settings and recovery |
| APP-05 | Input aids | C1 | planned | Special characters, short-title/key templates, input zoom and contextual help |
| EXT-01 | Extension/local API | Z10, Z0 | planned | Versioned API, sandboxed plugins and permissions |
| HELP-01 | Documentation and sample project | C1 | partial | Context help, complete manual and optional examples |

Sources (primary documentation):

- C1: [Citavi 7 feature overview](https://www1.citavi.com/sub/manual7/en/feature_overview.html)
- Z0: [Zotero documentation index](https://www.zotero.org/support/)
- Z1: [Adding items](https://www.zotero.org/support/adding_items_to_zotero)
- Z2: [Collections and tags](https://www.zotero.org/support/collections_and_tags)
- Z3: [Searching](https://www.zotero.org/support/searching)
- Z4: [Related items](https://www.zotero.org/support/related)
- Z5: [Duplicate detection](https://www.zotero.org/support/duplicate_detection)
- Z6: [Sync](https://www.zotero.org/support/sync) and [groups](https://www.zotero.org/support/groups)
- Z7: [Feeds](https://www.zotero.org/support/feeds)
- Z8: [Importing](https://www.zotero.org/support/moving_to_zotero)
- Z9: [Reader and notes](https://www.zotero.org/support/pdf_reader)
- Z10: [Zotero 10 changelog](https://www.zotero.org/support/changelog)
- Z11: [Notes](https://www.zotero.org/support/notes)
- Z12: [Citation styles](https://www.zotero.org/support/styles) and [bibliographies](https://www.zotero.org/support/creating_bibliographies)
- Z13: [Word processor integration](https://www.zotero.org/support/word_processor_integration)
- T1: [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

Source labels identify where a capability was discovered; acceptance targets are
our engineering requirements. Citavi AI and Zotero 10 reading/search improvements
are included so this does not silently target older versions. Legacy Citavi
behavior such as automatic gender inference and bookseller ordering remains
explicitly planned; it is not implemented or counted as verified.

## Parity verification gate

For every row: record exact upstream versions; enumerate subfeatures; run legal
interoperability fixtures in both source products and this app; compare data and
user-visible behavior; verify offline/error/recovery paths; run Windows/Linux/macOS
checks; document any differences. Do not derive a percentage from partially
implemented rows. Unknown details remain open instead of being assumed complete.
