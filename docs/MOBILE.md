# Flutter Android app

The phone app uses a native Flutter UI and the **same Rust domain, application,
interchange and SQLite storage crates** as the React/Tauri desktop application.
A small C ABI in `crates/mobile-ffi` exposes the shared command protocol from
`crates/transport`. Dart calls this library from a worker isolate, keeping file
I/O and imports off the UI thread. No desktop server, account or network connection
is required to use the app after installation.

## Build on your current Ubuntu setup

From the repository root:

```sh
bash scripts/build.sh android
# If Docker access needs sudo:
bash scripts/build.sh android --sudo
# Equivalent with Node.js installed:
npm run installer -- android
```

The default is a development-signed **universal debug APK**, containing ARM64,
ARMv7 and x86_64 native libraries. It requires **Android 7.0 / API 24 or newer**.
Modern phones usually use ARM64; a smaller ARM64-only build is available:

```sh
bash scripts/build.sh android --target aarch64-linux-android
```

The universal debug build is approximately **161 MiB**; architecture-specific or
release-mode builds can be smaller.

Default output:

```text
artifacts/android/universal/research-workbench-debug.apk
```

Architecture-specific builds use their Rust triple as the directory name.
`--mode release` creates `research-workbench-release.apk`, also signed with the
local development key. These APKs are for testing, not Play Store releases.

Docker, Bash and tar are the only host requirements. The shared Dockerfile's
`android` target pins Flutter **3.47.7**, cargo-ndk **4.1.2**, Android API **36**,
Build Tools **36.0.0**, NDK **28.2.13676358**, and Java **17**. Flutter and command-line
SDK downloads are SHA-256 verified. The initial build downloads several GB and
accepts the standard [Android SDK developer licenses](https://developer.android.com/studio#downloads).
Use the SDK only under those terms. The image is cached for subsequent builds.
Application Cargo, Gradle and pub caches are disposable, so a fresh APK build still
needs network access for dependencies. The builder uses Linux x64 tools; Docker
Desktop on ARM hosts can emulate that image, but this host combination is untested.

The command analyzes Dart, runs Flutter tests against an actual Rust shared library
and disposable SQLite databases, compiles the Rust Android libraries, and packages
the APK. It stops when a check fails. Native libraries are rebuilt, preventing old
ABI variants from accidentally entering an architecture-specific APK.

```sh
bash scripts/build.sh android --check-only
bash scripts/build.sh android --skip-image-build
```

A toolchain check does not compile the application. It can build/download the
Docker toolchain if its image does not exist yet. No host Android/Flutter/Rust
installation or USB access is needed to produce the APK.

## Install on your Android phone

You can copy the APK to your phone and open it in the Files app. Allow installation
from that app when Android prompts you. Alternatively, use USB debugging:

1. Enable Developer options and USB debugging on your phone.
2. Install Android platform-tools (`adb`) on your computer. On Ubuntu:
   `sudo apt-get install adb`.
3. Connect the phone by USB, unlock it and accept the debugging authorization.
4. Run `adb devices`; your phone should show the state `device`.
5. From the repository root, run:

```sh
bash scripts/install-android.sh
# If multiple devices are connected:
bash scripts/install-android.sh --device YOUR_DEVICE_SERIAL
# For an ARM64-specific APK:
bash scripts/install-android.sh --apk artifacts/android/aarch64-linux-android/research-workbench-debug.apk
```

The script installs with `adb install -r` and launches Research Workbench. It only
selects an authorized device and never uninstalls automatically. Docker does not
need privileged mode or direct USB access. See Flutter's official
[physical Android device setup](https://docs.flutter.dev/platform-integration/android/setup).

Keep `artifacts/android/.signing/debug.keystore`: the build reuses this local key
so later APKs can update the installed app while retaining its local library.
The development key is ignored by Git and never included in the source archive.
Deleting it generates a different key on the next build; Android will then reject
an update signed by that key. Restore the original key instead of uninstalling.
Uninstalling removes the phone's local library, so export a snapshot beforehand
if you choose to uninstall manually.

## Try the application

The library starts empty. Tap **Try fictional sample references** for explicit
sample data, or add a reference yourself. You can:

- Create/edit references with type, creators/roles, year, DOI, URL, abstract,
  tags and collection membership; preserve other imported metadata.
- Search through the Rust service, including linked note text.
- Create/edit/reparent collections; browse tags, trash and duplicate candidates.
- Move references to trash and restore them.
- Write source-linked notes, quotations, paraphrases, summaries, comments and ideas.
- Create/edit tasks with source, due date, priority and status; mark them complete.
- Import CSL JSON or basic RIS, and restore a full snapshot into an empty library.
- Export CSL JSON, basic RIS, a basic text bibliography or a full snapshot;
  save with Android's file picker or copy the text.

Restart the app after saving a record to check persistence. Turn off Wi-Fi/mobile
data to check offline use. The database is `library.sqlite3` in Android's private
app support directory for `org.researchworkbench.mobile`. Updating the installed app
with a compatible key retains it; **uninstalling the app removes it**.

The phone and desktop have **separate local libraries**. To transfer data, export
**Full library snapshot** on one device and restore it into an empty library on
the other. Snapshots include metadata, collection relationships, notes, tasks and
trash, and preserve IDs/revisions. Automatic sync, managed attachments/readers,
full CSL processing and the remainder of the desktop parity roadmap are not yet
implemented. Snapshot restore retains the existing 10 MiB/10,000-record limits.

## Code layout and local development

| Module | Role |
|---|---|
| `crates/domain`, `storage`, `interchange`, `application` | Shared Rust business rules, transactions, formats and schema |
| `crates/transport` | Shared JSON command dispatcher for mobile and browser development |
| `crates/mobile-ffi` | C ABI, bounded UTF-8 buffers, panic boundary and Rust-owned result allocation/free |
| `mobile/lib/core` | Dart FFI worker, command interface, library state, JSON records and theme |
| `mobile/lib/features` | Library, knowledge, task and transfer screens |
| `mobile/lib/widgets` | Shared editor, unsaved-change protection, badges and empty states |
| `mobile/test` | Real Rust/Dart FFI tests and Flutter workflow/layout tests |
| `mobile/integration_test` | Packaged-library test for an Android device/emulator |

The React and Flutter UIs are separate; their Rust backend and storage format are
shared. Both use the same [Orbit icon from Lucide](https://lucide.dev/icons/orbit).
Its full ISC/Feather notices are bundled, registered in Flutter's license page,
and documented in [icon attribution](../assets/icons/README.md).

For native development, install Flutter 3.47.7, Java 17, the Android SDK/NDK above,
Rust, Node.js and cargo-ndk 4.1.2, and set `ANDROID_NDK_HOME` to the NDK folder.
Install Rust's `aarch64-linux-android`, `armv7-linux-androideabi` and
`x86_64-linux-android` targets. See [Flutter setup](https://docs.flutter.dev/platform-integration/android/setup)
and [cargo-ndk](https://github.com/bbqsrc/cargo-ndk). On a Linux/macOS development host:

```sh
bash scripts/build.sh android --native --target aarch64-linux-android
cd mobile
flutter devices
flutter run -d YOUR_DEVICE_SERIAL
```

The native build leaves its generated Android libraries in `mobile/android/app/src/main/jniLibs/`.
A Docker build works in a disposable copy, so it does not leave those libraries in
the source tree. For phone integration tests, first do the native build, then:

```sh
cd mobile
flutter test integration_test/native_workflows_test.dart -d YOUR_DEVICE_SERIAL
```

To analyze/test just the UI and native command bridge on Linux:

```sh
cargo build --locked -p research-mobile-ffi
cd mobile
flutter pub get --enforce-lockfile
flutter analyze
RESEARCH_NATIVE_TEST_LIBRARY=../target/debug/libresearch_mobile.so flutter test
```

Use an absolute `RESEARCH_NATIVE_TEST_LIBRARY` path if your Cargo target directory
is customized. macOS uses `.dylib`; Windows uses `research_mobile.dll`.
Physical phone installation, file-picker interactions and Android lifecycle tests
still need execution on a connected Android device; desktop Flutter tests do not
replace those checks.
