#!/usr/bin/env bash
set -euo pipefail
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_dir=$(dirname "$script_dir")
target=universal
mode=debug
check_only=false
skip_install=false
while (($#)); do
  case "$1" in
    --target)
      if (($# < 2)); then echo '--target needs an Android Rust triple.' >&2; exit 1; fi
      case "$2" in aarch64-linux-android|armv7-linux-androideabi|x86_64-linux-android) ;; *) echo "Unsupported Android target: $2" >&2; exit 1 ;; esac
      target=$2; shift 2 ;;
    --mode)
      if (($# < 2)); then echo '--mode needs debug or release.' >&2; exit 1; fi
      case "$2" in debug|release) mode=$2 ;; *) echo 'Mode must be debug or release.' >&2; exit 1 ;; esac
      shift 2 ;;
    --check-only) check_only=true; shift ;;
    --skip-install) skip_install=true; shift ;;
    --help) exec bash "$script_dir/build.sh" --help ;;
    *) echo "Unknown Android build argument: $1" >&2; exit 1 ;;
  esac
done
for tool in flutter cargo rustc cargo-ndk keytool java node; do
  if ! command -v "$tool" >/dev/null 2>&1; then echo "Missing $tool. Use bash scripts/build.sh android for Docker, or see docs/MOBILE.md." >&2; exit 1; fi
done
ndk_dir=${ANDROID_NDK_HOME:-}
if [[ ! -d "$ndk_dir/toolchains/llvm" ]]; then echo 'Set ANDROID_NDK_HOME to the installed NDK directory.' >&2; exit 1; fi
abis=(); rust_targets=(); flutter_targets=()
case "$target" in
  universal) abis=(arm64-v8a armeabi-v7a x86_64); rust_targets=(aarch64-linux-android armv7-linux-androideabi x86_64-linux-android); flutter_targets=(android-arm64 android-arm android-x64) ;;
  aarch64-linux-android) abis=(arm64-v8a); rust_targets=("$target"); flutter_targets=(android-arm64) ;;
  armv7-linux-androideabi) abis=(armeabi-v7a); rust_targets=("$target"); flutter_targets=(android-arm) ;;
  x86_64-linux-android) abis=(x86_64); rust_targets=("$target"); flutter_targets=(android-x64) ;;
esac
for rust_target in "${rust_targets[@]}"; do
  libdir=$(rustc --print target-libdir --target "$rust_target")
  if [[ ! -d "$libdir" ]]; then echo "Missing Rust target. Run: rustup target add $rust_target" >&2; exit 1; fi
done
flutter config --no-analytics
flutter --version
cargo ndk --version
if $check_only; then echo "Android prerequisites passed ($target, $mode). No application compiled."; exit 0; fi
export_dir=${INSTALLER_EXPORT_DIR:-"$repo_dir/artifacts/android"}
signing_dir="$export_dir/.signing"
mkdir -p "$signing_dir"
export RESEARCH_ANDROID_KEYSTORE="$signing_dir/debug.keystore"
if [[ ! -f "$RESEARCH_ANDROID_KEYSTORE" ]]; then
  (umask 077; keytool -genkeypair -keystore "$RESEARCH_ANDROID_KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Android Debug,O=Research Workbench,C=US')
fi
cd "$repo_dir"
if ! $skip_install; then (cd mobile; flutter pub get --enforce-lockfile); fi
# Native C ABI integration tests use the same Rust shared library on this host.
cargo build --locked -p research-mobile-ffi
metadata=$(cargo metadata --locked --no-deps --format-version 1)
native_library=$(node --input-type=module -e 'const metadata=JSON.parse(process.argv[1]); const file=process.platform==="darwin"?"libresearch_mobile.dylib":process.platform==="win32"?"research_mobile.dll":"libresearch_mobile.so"; process.stdout.write(metadata.target_directory+"/debug/"+file);' "$metadata")
(cd mobile; flutter analyze; RESEARCH_NATIVE_TEST_LIBRARY="$native_library" flutter test)
ndk_args=()
for abi in "${abis[@]}"; do ndk_args+=(-t "$abi"); done
# Remove only generated native libraries to avoid packing stale ABI variants.
rm -rf "$repo_dir/mobile/android/app/src/main/jniLibs"
cargo ndk --platform 24 "${ndk_args[@]}" -o mobile/android/app/src/main/jniLibs build --locked --release -p research-mobile-ffi
flutter_archs=$(IFS=,; echo "${flutter_targets[*]}")
(cd mobile; flutter build apk "--$mode" --target-platform "$flutter_archs")
apk="$repo_dir/mobile/build/app/outputs/flutter-apk/app-$mode.apk"
if [[ ! -s "$apk" ]]; then echo "Missing generated APK: $apk" >&2; exit 1; fi
output="$export_dir/$target"
mkdir -p "$output"
cp "$apk" "$output/research-workbench-$mode.apk"
echo "Android APK exported: $output/research-workbench-$mode.apk"
