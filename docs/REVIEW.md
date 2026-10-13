# Implementation review

Reviewed on 2026-10-13. This reviews the initial local foundation, not the complete
parity roadmap. No feature has passed comparison against installed Citavi and
Zotero on all three desktop platforms.

## Evidence

| Check | Result | Scope |
|---|---|---|
| Rust regression tests | 19 passed | Domain, SQLite persistence/recovery, formats, shared commands and native FFI persistence/memory ownership |
| Rust Clippy, warnings denied | Passed | Core workspace default members, including development adapter |
| Rust formatting | Passed | All workspace source, including desktop adapter |
| Frontend tests | 11 passed | Transport routing/errors, reference/knowledge/task/import workflows, unsaved edit protection |
| TypeScript + Vite production build | Passed | React application and typed bridge |
| Chromium end-to-end tests | 2 passed | React -> development transport -> actual Rust -> SQLite |
| npm dependency audit | No known vulnerabilities | Resolved dependency tree at validation time |
| Installer script regression tests | 23 passed | Native/cross command routing, OS/architecture/format guards, locked builds, spaced paths, check-only, complete artifact exports and executable permissions, container source isolation and failure propagation with stub tools |
| Native Linux Tauri release | Passed in container | Rust application compiled against Ubuntu 24.04 GTK/WebKit; host-native build remains unavailable on Ubuntu 20.04 |
| Linux container toolchain | Passed | Ubuntu 24.04 image with Node 22, Rust 1.99 and GTK/WebKit development libraries; actual preflight succeeded |
| Linux installer generation | Passed | Actual x86_64 DEB, RPM and AppImage generated; Debian metadata and contents inspected |
| Windows cross toolchain | Passed | Ubuntu 24.04 Docker image, cargo-xwin 0.23.1, Rust MSVC target, LLVM 18, NSIS and Microsoft SDK; real C compiler smoke test verifies absolute/spaced paths and AMD64 COFF output |
| Windows NSIS cross-build | Passed | Actual Rust Windows release and x64 NSIS installer generated and exported; Windows installation and GUI launch remain untested |
| Native Windows/macOS builds and installers | Not run | Native CI matrix is defined, but has not been executed |
| Flutter analyzer | Passed | No Dart diagnostics |
| Flutter native/UI tests | 6 passed | Actual Rust shared library and disposable SQLite; persistence, metadata, atomic imports, search, snapshot restore, editing and navigation |
| Android native libraries | Passed | ARM64, ARMv7 and x86_64 Rust/SQLite compiled with NDK 28.2 |
| Android universal APK | Passed | Actual debug APK generated; v2 signature verified, manifest/ABIs/icon/license checked; all ARM64 libraries have 16 KiB ELF alignment |
| Modern UI previews | Reviewed | React desktop/narrow browser layouts and Flutter at 430 × 932; navigation/layout checks passed |

The browser journeys create/edit records, assign collections/tags, reload to
verify persistence, create a source-linked quotation and dated task, inspect the
full snapshot, import references, review duplicate candidates, trash/restore an
item and reject a malformed import without partial writes. They also verify
foreign-origin and unknown-command rejection by the development API.

This host initially lacked Rust and a C compiler. Rust 1.99 and an isolated Zig
C compiler were provisioned under `/tmp` for the backend checks. Chromium ran
using Playwright's Ubuntu 24.04 fallback package on this Ubuntu 20.04 host. This
is browser verification, not native Linux platform certification.

## Findings corrected

- Added transactional writes and foreign keys so failed imports/restores do not
  leave partial libraries or dangling source/category links.
- Added optimistic revision checking to stop stale editors overwriting records.
- Reject collection cycles, unknown schema versions and invalid calendar dates.
- Retain original unknown CSL/RIS metadata; warn when format mappings are smaller
  than the application model. Preserve unmapped RIS types on RIS re-export.
- Keep additional CSL creator attributes with their creator. Removing or renaming
  one author no longer transfers another author's suffix/particles by array index.
- Include manually entered DOI/URL in quick search, not only imported field maps.
- Refuse snapshot exports that exceed the corresponding restoration limits,
  rather than producing a recovery file this version cannot restore.
- Make hierarchy rendering iterative to avoid recursive stack exhaustion on
  deeply nested collections.
- Align Vite's proxy host rewriting with the development API's host checks.
- Protect unsaved editor data when changing workspaces/items and expose backend
  errors without clearing the current draft.
- Updated Vitest after the initial dependency audit identified test-tool advisories.
- Added native installer entry points for Windows NSIS/MSI, Linux DEB/RPM/AppImage
  and macOS APP/DMG. The shared runner validates prerequisites/targets, honors Cargo
  output configuration and propagates failures. CI calls the same entry points.
- Added an Ubuntu 24.04 Docker builder for hosts such as Ubuntu 20.04 that lack
  WebKitGTK 4.1. It exports only installer artifacts and does not change host
  packages. Its runtime baseline remains Ubuntu 24.04.
- Consolidated installer commands under `scripts/build.sh`, `scripts/build.ps1`
  and the equivalent `npm run installer -- <platform>`. Linux/macOS hosts use
  Docker for Linux/Windows destinations; native builds are selected explicitly.
  Both native and container builds export finished bundles to `artifacts/`.
- Added a Windows x64 MSVC/NSIS Docker cross-target with Clang/LLVM, LLD,
  cargo-xwin 0.23.1 and a cached Microsoft CRT/SDK. Container guards reject MSI
  and unsupported Windows architectures before image building. The Dockerfile
  and source/export orchestration are shared with the Linux target.
- Made Tauri managed-state access explicit through `State::inner()` before
  compiling the desktop application in the container.
- Gave the desktop library a distinct Rust target name to avoid its Windows PDB
  debug-output filename colliding with the executable's output.
- Added a clang-cl adapter for absolute Linux C/C++ paths and exposed Ubuntu's
  LLVM Windows resource/linker tools. This fixes compiler detection warnings
  found during real Windows cross-builds; the image exercises the C compiler
  before it is used for the application.

## Architecture/security review

The domain, storage, interchange and application crates have no Tauri dependencies.
Frontend feature modules use one typed bridge; the command adapters delegate to
the same application service. SQLite identifiers are internal constants; user
values are bound parameters. Imported text is rendered as text, never executed
as markup. The webview has no shell/filesystem plugin and a restrictive production
CSP. Desktop commands only access the managed application database. The optional
development HTTP server binds loopback, checks host/origin/content type and limits
request sizes; it is not a deployable sync server.

The SQLite schema and JSON snapshot both have explicit versions. Unknown future
versions fail instead of being downgraded. A restore requires an empty library,
preserves linked IDs, sorts collection parents before children and commits once.
Trash retains source records so notes/tasks remain referentially valid.

## Remaining limitations and release gates

- The feature matrix contains many **planned** and **partial** rows. PDF/EPUB
  readers, attachments, CSL citation processing, BibTeX, source-service lookup,
  browser/document integrations, sync and collaboration are not implemented.
- Metadata, creators and reference types have general records, not exhaustive
  source-specific validation/migration mappings. Creator roles currently support
  a common CSL subset; unsupported role arrays remain in imported metadata.
- RIS is a basic mapping with warnings, not full interoperability. In particular,
  date precision, creator roles and some identifier fields need fuller mappings.
- Quick search scans records/notes in memory. It needs indexing, pagination and
  large-library performance tests. Duplicate detection is candidate grouping,
  not a full fuzzy detector or merge engine.
- Collections and knowledge categories share one hierarchy; independent category
  systems and manual knowledge ordering remain planned.
- No rich text, attachments, permanent deletion, undo/redo, multi-library service,
  automatic backups, schema-upgrade recovery or backup rotation yet.
- Snapshot restore is limited to 10 MiB and 10,000 total records. Large libraries
  need a direct SQLite backup until streaming/recovery support is implemented.
- Browser dirty-state protection is tested; native close handling, keyboard/screen
  reader behavior, contrast, high DPI and localization need platform audits.
- Tauri handlers/configuration compiled in the Ubuntu 24.04 container and all three
  Linux installer formats were generated. A Windows MSVC release and NSIS installer
  were cross-built from this Linux host. Actual GUI launches, installation smoke
  tests and Windows/macOS native builds remain required before cross-platform
  support can be called verified. These Linux artifacts do not target Ubuntu 20.04.
- Installers are configured but not signed/notarized. CI results, signed updates,
  packaging licenses and native smoke tests are remaining release requirements.
  Installer orchestration has passed isolated tests on Linux; the PowerShell
  wrapper and actual Windows/macOS packaging have not been executed on this host.
- Rust dependency advisories have not been audited with a dedicated Rust audit
  tool in this session. npm's clean report is not a universal security guarantee.

Full parity requires finishing the ordered milestones in `PLAN.md`, expanding
the discovery inventory into subfeature fixtures and running the comparison gate
in `FEATURES.md`. This foundation should not be described as a complete replacement.

## Modern frontend and Android companion

The React frontend now uses a dark navy theme, cyan/violet accents, a consistent
Lucide icon set, updated typography/panels and narrow-screen navigation. The
underlying editing/import/export workflows remain covered by the React tests and
real-backend browser journeys. A stale reference selection found during the
trash/restore journey was corrected: newer snapshots/queries cannot downgrade
an editor to an older revision, and dirty drafts remain protected.

The Flutter Android app has an independent native UI and shares the Rust
application/domain/storage/interchange crates. `crates/transport` centralizes the
browser/mobile JSON dispatcher. `crates/mobile-ffi` checks UTF-8 buffer sizes,
returns Rust-owned JSON results and exposes an explicit deallocator. A persistent
Dart worker serializes requests off the UI thread; closed clients settle pending
reply ports. The Rust SQLite schema and format limitations are unchanged.

The universal APK is approximately 161 MiB because it is a debug build with three
architectures. Its manifest identifies `org.researchworkbench.mobile`, version
0.1.0, minimum API 24 and target API 36. It bundles the real Rust shared library
for each architecture, the Orbit icon, its license and explicitly fictional sample
references. ABI-specific and release-mode builds are available; these still use
a development key and are not Play Store releases.

The Docker Android build runs Dart analysis and the native/UI tests before
compilation. A persistent key under `artifacts/android/.signing/` lets compatible
updates retain the phone's library. The install script requires an authorized
ADB device, uses replacement installation and never uninstalls automatically.
The source archive excludes this signing directory and generated Flutter/native
build inputs. SDK packages and developer-license requirements are documented.

The updated Windows NSIS installer was also cross-built with the new UI, icon and
bundled Lucide license. The new frontend/Flutter code has not been installed or
launched on a physical Android phone, and Android file-picker/lifecycle behavior
remains a device-test gate. Desktop and phone libraries are separate; snapshots
provide manual transfer. Automatic sync and full Citavi/Zotero parity remain
outside the completed foundation.
