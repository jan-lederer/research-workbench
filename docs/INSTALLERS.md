# Building installers

Use one entry point and choose the destination platform:

```sh
bash scripts/build.sh windows
bash scripts/build.sh linux
bash scripts/build.sh macos
bash scripts/build.sh android
```

The equivalent command on any host with Node.js 22+ is:

```sh
npm run installer -- windows
```

On Windows, you can also use PowerShell:

```powershell
.\scripts\build.ps1 windows
```

Run commands from the project directory. The scripts also work from another
working directory when called by absolute path. They stop on failed prerequisite,
compilation, packaging or artifact-export checks. This project is a working
foundation; building an installer does not imply complete Citavi/Zotero parity.

## What each command builds

| Host | Destination | Default environment | Default installers |
|---|---|---|---|
| Linux, including Ubuntu 20.04 | `windows` | Docker, Rust MSVC cross-target + cargo-xwin | NSIS `.exe`, Windows x64 |
| Linux | `linux` | Docker, Ubuntu 24.04 | `.deb`, `.rpm`, `.AppImage`, builder's native architecture |
| Linux | `android` | Docker, Flutter + Rust Android NDK | Universal development APK for ARM64, ARMv7 and x86_64 |
| macOS | `windows` | Docker with Linux containers | NSIS `.exe`, Windows x64; this host combination is not verified |
| macOS | `linux` | Docker with Linux containers | Linux bundles, builder's native architecture; this host combination is not verified |
| macOS | `macos` | Native macOS toolchain | `.app`, `.dmg` |
| Windows | `windows` | Native Windows toolchain | NSIS `.exe` |

For the Android app, APK modes, phone installation and shared-code architecture,
see [Flutter Android app](MOBILE.md). Android builds work on Ubuntu 20.04 hosts
through Docker and require Android 7.0/API 24+ on the phone. macOS Docker hosts
can use the x64 Android image through emulation; that host combination is untested.

macOS installers require macOS. The Windows host dispatcher currently handles
Windows native builds only; use a Linux host for Linux packages. MSI generation
requires Windows. The Windows cross builder deliberately supports only x64 NSIS.

## Your Ubuntu 20.04 setup

Docker, Bash and tar are the only host prerequisites for these commands:

```sh
# Windows x64 NSIS installer:
bash scripts/build.sh windows

# Linux installers with an Ubuntu 24.04 runtime baseline:
bash scripts/build.sh linux
```

If access to Docker requires sudo, add `--sudo` rather than running the whole
script as root:

```sh
bash scripts/build.sh windows --sudo
```

Docker must be installed and its daemon running. See the official
[Docker Ubuntu installation instructions](https://docs.docker.com/engine/install/ubuntu/)
for supported hosts. Current installation instructions target newer Ubuntu
releases; this workspace already has a working Docker daemon.

The first invocation builds the selected toolchain image and downloads dependencies.
The Windows image installs Clang/LLVM, LLD, NSIS, Rust's Windows MSVC target and
**cargo-xwin 0.23.1**, then caches Microsoft's CRT/Windows SDK. SDK use is subject
to [Microsoft's license](https://go.microsoft.com/fwlink/?LinkId=2086102), as
[documented by cargo-xwin](https://github.com/rust-cross/cargo-xwin).
Later builds reuse Docker layers, including the installed tools and SDK. Each
application build runs in a disposable source copy; Cargo/npm application caches
are not persisted. Allow several minutes and several GB of disk space.

To reuse the existing image without rebuilding its toolchain, or just check it:

```sh
bash scripts/build.sh windows --skip-image-build
bash scripts/build.sh windows --check-only
```

`--check-only` still builds the image if needed and can download tools/SDKs, but
it does not install the app's npm dependencies or compile the application.
`--skip-image-build` requires that the selected image already exists.

Both builders come from [scripts/containers/Dockerfile](../scripts/containers/Dockerfile),
using the `windows` or `linux` Docker build target. The shared runner
[scripts/build-container.sh](../scripts/build-container.sh) archives explicit build
inputs. It excludes host dependencies, build directories, `.git`, private
configuration directories and `.env*` files. Only the platform's artifact
output directory is mounted. Containers run with your UID/GID, preserving
ownership without privileged mode, FUSE devices or host toolchain changes.

Windows compilation follows [Tauri's NSIS cross-compilation setup](https://v2.tauri.app/distribute/windows-installer/#build-windows-apps-on-linux-and-macos).
The build uses `cargo-xwin` as the Tauri runner and builds the application itself
for `x86_64-pc-windows-msvc`, including the bundled SQLite C dependency.
The Windows image also checks absolute C source paths containing spaces,
preprocessing and actual AMD64 COFF object generation. Its `clang-cl` adapter
handles Linux paths that Clang would otherwise interpret as Windows switches.

The build may print nonfatal notices about experimental cross-compilation,
missing optional CRT debug symbols, NSIS console encoding, or unsigned output.
The scripts still propagate actual compiler/bundler errors. Signing and Windows
installation/GUI testing remain separate checks.

## Output

All entry points export finished installers to the same directory structure:

```text
artifacts/
  windows/x86_64-pc-windows-msvc/nsis/*-setup.exe
  windows/x86_64-pc-windows-msvc/msi/*.msi       # optional, Windows native only
  linux/x86_64-unknown-linux-gnu/deb/*.deb
  linux/x86_64-unknown-linux-gnu/rpm/*.rpm
  linux/x86_64-unknown-linux-gnu/appimage/*.AppImage
  macos/<target-triple>/macos/*.app
  macos/<target-triple>/dmg/*.dmg
  android/universal/research-workbench-debug.apk
```

Other supported architectures use their corresponding target triple. Only
finished bundles are exported, preserving AppImage executable permissions and
macOS application contents. Native Cargo bundle output also remains under the
build directory reported by `cargo metadata`; `CARGO_TARGET_DIR` is honored.
The source workspace is not modified by Docker compilation.

These are development installers. Native builds inherit Tauri signing/notarization
configuration and environment variables. Docker builds do not automatically
forward host credentials or signing environment variables. Public distribution
still requires signing/notarization and installation/launch tests on target OSes.

## Native builds and architecture options

Use `--native` to use local tools on a matching OS. All native builds require
Node.js 22+, npm and stable Rust. They use `npm ci` unless `--skip-install` is set.
Cargo builds enforce the checked-in lockfile.

**Windows:** install Visual Studio Build Tools with **Desktop development with C++**
and the Windows SDK; use Rust's MSVC toolchain. WebView2 is needed to run the app.
Tauri downloads its Windows bundling tools. To build both NSIS and MSI:

```powershell
npm run installer -- windows --bundles nsis,msi
# Equivalent:
.\scripts\build.ps1 windows -Bundles nsis,msi
```

MSI packaging additionally requires Windows' VBScript optional feature. See
[Tauri's Windows installer guide](https://v2.tauri.app/distribute/windows-installer/).
Native Windows targets: `x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`,
`i686-pc-windows-msvc`. ARM64 also needs Visual Studio's ARM64 C++ build tools.

**Linux:** install a C compiler, pkg-config, GTK 3, WebKitGTK 4.1, GLib >= 2.70
and patchelf. On Ubuntu 24.04:

```sh
sudo apt-get update
sudo apt-get install -y build-essential pkg-config libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev patchelf
bash scripts/build.sh linux --native
```

Linux targets: `x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`.
AppImage packaging requires the builder's matching native architecture.

**macOS:** install Xcode command line tools with `xcode-select --install`.
For a universal Intel + Apple Silicon build:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
bash scripts/build.sh macos --target universal-apple-darwin
```

macOS targets: `aarch64-apple-darwin`, `x86_64-apple-darwin`,
`universal-apple-darwin`. Install non-default Rust targets with `rustup target add`;
target installation alone does not provide a native compiler or SDK.

## Common options

| Option | Effect |
|---|---|
| `--native` | Use the matching host OS and its local toolchain |
| `--target TRIPLE` | Select a validated architecture |
| `--bundles FORMATS` | Select a comma-separated subset: Windows `nsis,msi`, Linux `deb,rpm,appimage`, macOS `app,dmg` |
| `--check-only` | Check tools/targets without compiling the application |
| `--sudo` | Docker only: elevate Docker commands, keeping your user ownership |
| `--skip-image-build` | Docker only: reuse an already built image |
| `--skip-install` | Native only: reuse existing npm dependencies |
| `--mode debug\|release` | Android only: select a development APK mode |
| `--help` | Show usage |

The Windows Docker route rejects MSI and non-x64 targets before building its
image. Unsupported host/platform combinations fail with an actionable error.
For npm commands, pass options after `--`, e.g.
`npm run installer -- linux --native --bundles deb`.
PowerShell uses `-Target`, `-Bundles`, `-CheckOnly` and `-SkipInstall`.

## Ubuntu 20.04 runtime limitation

Building **on** Ubuntu 20.04 works with Docker. The generated Linux application
currently targets an Ubuntu 24.04 runtime baseline. It cannot run natively on
Ubuntu 20.04: Tauri 2 requires WebKitGTK 4.1, and the current container-built Linux
executable references glibc 2.39 symbols while Ubuntu 20.04 has glibc 2.31.
An AppImage does not automatically solve those requirements. See the
[Tauri maintainer's explanation](https://github.com/tauri-apps/tauri/issues/8897).

A separate legacy Tauri 1/WebKitGTK 4.0 desktop target and Ubuntu 20.04 builder
would require changes to the desktop configuration and frontend bridge, followed
by installation/GUI tests. That target is not implemented. Changing only the
Docker base version will fail. To test existing application workflows on this
host, use the [browser development adapter](../README.md#browser-development-with-the-real-rust-backend).
Windows cross-built installers run on Windows and do not depend on the Linux
host's glibc or WebKitGTK versions.

## Checks, CI and compatibility aliases

Run `npm run test:installers` to test routing, allowed targets/formats, lockfile
arguments, source isolation, failure propagation and artifact exports with
isolated stub tools. This does not replace actual compilation or installer tests.
The native CI matrix uses the same unified entry point with `--native` and uploads
`artifacts/`. A separate Linux CI job builds the Windows NSIS cross-target.

Older `installer:windows`, `installer:linux`, `installer:linux:container` and
`installer:macos` npm names are aliases to the unified command. The old shell and
PowerShell scripts remain for compatibility; use the commands at the top of this
document for new workflows. Low-level native scripts still need local tools.
