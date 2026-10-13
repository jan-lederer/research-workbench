# Implementation plan

## Architecture

Dependency direction:

```text
React feature modules -> typed bridge -> Tauri commands -> application service
                                                        -> storage -> domain
                                                        -> interchange -> domain
```

- `research-domain`: transport-neutral records and validation; no UI/database dependencies.
- `research-storage`: SQLite schema/migrations, transactions, integrity and queries.
- `research-interchange`: pure import/export functions and format diagnostics.
- `research-application`: use cases, references, organization, knowledge and tasks.
- `src-tauri`: app data directory, managed service, thin command handlers.
- `src/features`: independently organized React workflows; only bridge imports Tauri.
- Future `attachments`, `search`, `citations`, `capture`, `sync`, `integrations`
  crates own their logic behind interfaces. Avoid a generic plugin framework
  until actual implementations establish the necessary boundaries.

SQLite is the local source of truth. Desktop data lives under the OS app-data
directory. Use parameterized SQL, transactional imports, foreign-key checks and
optimistic revisions to prevent stale editors overwriting data. User metadata
keeps unknown fields for future schema expansion. Database backup/export is
separate from vendor-format export. Browser development mode is explicitly a
local preview and must never pretend to be the Rust backend.

## Ordered delivery

1. **Discovery**: inventory, source/version baseline, measurable acceptance targets.
2. **Local foundation**: Rust workspace, persistence, typed commands; reference
   CRUD/search/tags/trash, collection hierarchy, plain knowledge items, task
   planning, CSL-JSON and basic RIS interchange, portable JSON snapshot, basic
   text bibliography. Functional React UI and automated regression tests.
3. **Metadata and migration**: complete type/field/creator mapping, batch editing,
   relationships, duplicate merge, undo, rich notes, saved/advanced searches;
   BibTeX and remaining migration formats with explicit loss reporting.
4. **Documents**: managed attachments, PDF/EPUB/HTML reader, annotation round-trip,
   full-text indexing, knowledge links, image items, accessibility and speech.
5. **Capture and discovery**: identifier resolvers, browser extensions, translators,
   feeds, catalogs, proxy/OpenURL adapters and provider-backed research assistance.
6. **Writing**: conformant CSL engine, style library/editor, bibliography outputs,
   Word/LibreOffice/Google Docs add-ins, LaTeX and document conversion/recovery.
7. **Sync and teams**: independently deployable service, identity/permissions,
   revision protocol, conflict UI, attachment/WebDAV sync and shared libraries.
8. **Release/parity audit**: complete itemized comparison, performance and recovery
   tests, localization, signed native installers/updater, platform accessibility
   and integration tests. Every inventory row must pass its verification gate.

The repository created here delivers milestone 2's initial subset. Later
milestones remain required to satisfy the requested 100% parity. Vendor cloud
credentials, actual source applications, Word/LibreOffice test hosts, browser
test profiles, platform build runners and signing credentials are inputs to the
final acceptance process, not reasons to claim parity early.

## Testing and review

- Domain: invalid/Unicode records, dates, creator data and hierarchy validation.
- Persistence: reopen database, atomic rollback, foreign-key integrity, revision
  conflicts, trash filtering, backup and snapshot recovery.
- Interchange: malformed input, unknown metadata, format fixtures, round-trips;
  unsupported data must be retained or reported.
- Application: representative create/edit/organize/note/task/import/export journey.
- Frontend: bridge routing/error propagation plus user workflows and dirty-editor
  protection. Production TypeScript/Vite build.
- Desktop: compile and lint Rust, then native package build on Linux/macOS/Windows
  through CI; actual installer/smoke testing is a separate release gate.
- Review: inspect data-loss paths, command exposure, startup errors, stale edits,
  migration versioning and UI error states. Record evidence in `docs/REVIEW.md`.

## Guardrails

No raw filesystem or shell access in the webview. Commands operate on validated
records in one application database. Do not execute imported markup. Initial
imports have size/record limits; all records validate before committing. Secrets
for future integrations belong in OS keychains. The core builds/tests without
Tauri so most logic can be verified without a graphical environment.
