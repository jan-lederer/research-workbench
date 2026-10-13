# Research Workbench

A modular local research application using **Rust + SQLite**, **Tauri 2**, and
**React + TypeScript** for Windows, Linux and macOS.
The [Flutter Android app](docs/MOBILE.md) uses the same Rust application core and
SQLite schema through a native FFI bridge, with its own offline library.

The desktop frontend uses a dark navy workspace, cyan/violet accents, consistent
Lucide icons and responsive navigation. The shared Orbit app icon is freely
licensed; see [icon attribution](assets/icons/README.md).

**This is an initial working foundation, not 100% Citavi/Zotero parity.**
The [feature inventory](docs/FEATURES.md) records the target and current gaps.
The [implementation plan](docs/PLAN.md) orders the remaining work. See
[review and validation](docs/REVIEW.md) for evidence and limitations.

## Working workflows

- Create/edit references with creator roles, organizations, dates, DOI/URL,
  publication metadata, abstracts and tags; preserve additional imported fields.
- Create, rename, nest and reparent collections; assign references to multiple
  collections and filter by collection or tag.
- Search metadata and linked knowledge; identify basic duplicate candidates.
- Move references to trash and restore them without removing linked knowledge/tasks.
- Capture notes, quotations, paraphrases, summaries, comments and ideas with
  reference links, page locators and category memberships.
- Plan reference or project tasks with type, due date, priority and status.
- Import/export CSL-JSON and basic RIS; generate a basic text bibliography.
- Download a full JSON library snapshot and restore it into an empty library.

Writes are transactional. Revisions reject stale edits. Foreign keys reject
missing sources/categories. Unknown metadata is preserved, while exports report
format limitations. No sample records are inserted automatically.
Import `fixtures/example.csl.json` to try clearly labeled fictional sample records.

## Desktop development

Install Node.js 22+, stable Rust with Cargo, and your platform's
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/): Windows requires
the MSVC build tools and WebView2; macOS requires Xcode command line tools;
Linux requires the GTK/WebKit development packages and a C compiler.

The following packages require a supported distribution such as Ubuntu 24.04.
Ubuntu 20.04 does not provide WebKitGTK 4.1 in its standard repositories. For
installer builds on that host, use the [unified Docker build](docs/INSTALLERS.md#your-ubuntu-2004-setup).

On Ubuntu 24.04:

```sh
sudo apt-get update
sudo apt-get install build-essential pkg-config libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev patchelf
npm ci
npm run desktop:dev
```

The production desktop database is `library.sqlite3` in Tauri's platform app-data
directory for `org.researchworkbench.desktop`. The frontend never gets a database
path or arbitrary filesystem/shell access.

## Browser development with the real Rust backend

Useful when the native WebKit SDK is unavailable. In two terminals:

```sh
npm ci
npm run dev:backend
```

```sh
npm run dev
```

Open http://127.0.0.1:1420. Vite proxies the application commands to the Rust
adapter on 127.0.0.1:4318. This uses actual SQLite persistence, with no browser
storage or fabricated backend. The development database defaults to
`target/dev-library.sqlite3`; **Cargo clean removes that development database**.
For a durable/custom development database:

```sh
cargo run -p research-dev-server -- /path/to/library.sqlite3
```

The HTTP adapter is for local development only and is not included in the Tauri
application. It rejects foreign browser origins and non-JSON write requests.

## Tests and builds

```sh
cargo test --locked
cargo fmt --all -- --check
cargo clippy --locked --all-targets -- -D warnings
npm test
npm run build
```

These Rust commands use workspace default members and do not require a GUI SDK.
With native prerequisites installed, also run:

```sh
cargo clippy --locked --workspace --all-targets -- -D warnings
npm run desktop:build
```

Finished installers are exported to `artifacts/<platform>/<target-triple>/`. The CI workflow
defines separate Linux, Windows and macOS build jobs. These are unsigned
development artifacts; signing/notarization and installer smoke tests are
remaining release work. CI has not been run from this workspace.

Use one installer command and choose the destination platform. Linux and Windows
builds use Docker on Linux/macOS hosts; macOS builds use the native macOS tools.
On Windows, the Windows build uses native tools. See
[Building installers](docs/INSTALLERS.md) for setup, options and runtime support:

```sh
bash scripts/build.sh windows  # Windows x64 NSIS .exe through Docker
bash scripts/build.sh linux    # Linux deb, rpm and AppImage through Docker
bash scripts/build.sh macos    # macOS app and DMG, run on macOS
bash scripts/build.sh android  # Flutter Android APK with native Rust/SQLite
# With Node.js 22+, equivalent on any supported host:
npm run installer -- windows
# Windows PowerShell:
# .\scripts\build.ps1 windows
```

All finished installers are under `artifacts/<platform>/<target-triple>/<format>/`.
Docker hosts need only Docker, Bash and tar. Use `--native` to select local tools
on the matching OS. Windows defaults to NSIS; `--bundles nsis,msi` adds MSI on a
Windows host. Linux container builds have an Ubuntu 24.04 runtime baseline;
they do not make the desktop application compatible with Ubuntu 20.04.

For your Android phone, build with `bash scripts/build.sh android`, then copy
`artifacts/android/universal/research-workbench-debug.apk` to the phone or run
`bash scripts/install-android.sh` with an authorized USB-debugging connection.
See [Android build, installation and testing](docs/MOBILE.md) for details.

End-to-end browser tests use a **disposable** backend database, not your research:

```sh
npx playwright install chromium
cargo run -p research-dev-server -- /tmp/research-e2e.sqlite3
# In another terminal: npm run dev
# In another terminal:
npm run test:e2e
```

The test creates records through the UI and verifies persistent state via export.
The adapter/frontend use fixed ports, so stop other instances before running it.

## Modules

| Module | Responsibility |
|---|---|
| `crates/domain` | Data model, shared errors and record validation |
| `crates/storage` | SQLite schema, transactions, revisions, referential integrity, recovery |
| `crates/interchange` | Pure format conversion, input limits, import/export diagnostics |
| `crates/application` | Search, duplicate candidates and research use cases |
| `crates/dev-server` | Local browser-development transport for the same application service |
| `crates/transport` | Shared JSON command protocol for browser development and mobile |
| `crates/mobile-ffi` | Small native C ABI used by the Flutter Android app |
| `mobile` | Modular Flutter UI, native worker, Android packaging and tests |
| `src-tauri` | Native lifecycle, app-data directory and command adapter |
| `src/bridge` | Typed frontend contract and transport selection |
| `src/features` | Reference, knowledge, task and interchange workflows |

There is deliberately no monolithic backend crate tied to React or Tauri.
New readers, citation engines, sync providers and integrations can depend on the
domain/application interfaces without pulling in the desktop shell.

## Current limits

No managed attachments/readers, full CSL processing, BibTeX support, browser
extensions, identifier lookup, document add-ins, sync/team service, automatic
duplicate merge, permanent deletion, rich-text editing, advanced/saved search,
undo, translations or signed releases yet. Search currently scans local records
and notes; large-library indexing/pagination is planned. Collections and knowledge
categories share one hierarchy in this version. Initial import and snapshot
restore limits are 10 MiB and 10,000 records. Restore requires an empty library.
Snapshots contain metadata/knowledge/tasks/trash, not files. RIS has a smaller
mapping than CSL-JSON; keep a snapshot before migration.

The app is implemented independently. No Citavi proprietary code or Zotero source
has been incorporated. MIT applies to this project's original source; dependency
and future adapter/style/translator licenses must be tracked separately.
