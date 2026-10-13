#!/usr/bin/env bash
set -euo pipefail
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_dir=$(dirname "$script_dir")
platform=${1:-}
case "$platform" in linux|windows|android) shift ;; *) echo 'Container platform must be linux, windows or android.' >&2; exit 1 ;; esac
use_sudo=false
skip_image=false
build_args=()
while (($#)); do
  case "$1" in
    --sudo) use_sudo=true; shift ;;
    --skip-image-build) skip_image=true; shift ;;
    --check-only) build_args+=(--check-only); shift ;;
    --target)
      if (($# < 2)); then echo '--target needs a target triple.' >&2; exit 1; fi
      case "$platform:$2" in
        linux:x86_64-unknown-linux-gnu|linux:aarch64-unknown-linux-gnu|windows:x86_64-pc-windows-msvc|android:aarch64-linux-android|android:armv7-linux-androideabi|android:x86_64-linux-android) ;;
        *) echo "Unsupported $platform container target: $2" >&2; exit 1 ;;
      esac
      build_args+=(--target "$2"); shift 2 ;;
    --bundles)
      if (($# < 2)); then echo '--bundles needs a format list.' >&2; exit 1; fi
      if [[ "$platform" = android ]]; then echo 'Android builds produce an APK; --bundles is not applicable.' >&2; exit 1; fi
      if [[ "$platform" = windows && "$2" != nsis ]]; then echo 'Windows Docker builds support NSIS only; MSI requires Windows.' >&2; exit 1; fi
      if [[ "$platform" = linux ]]; then
        IFS=',' read -r -a formats <<< "$2"
        if [[ -z "$2" || "$2" = *, || "$2" = ,* ]]; then echo 'Invalid bundle list.' >&2; exit 1; fi
        for format in "${formats[@]}"; do
          case "$format" in deb|rpm|appimage) ;; *) echo "Unsupported Linux bundle: $format" >&2; exit 1 ;; esac
        done
      fi
      build_args+=(--bundles "$2"); shift 2 ;;
    --mode)
      if [[ "$platform" != android || $# -lt 2 ]]; then echo '--mode debug|release is for Android only.' >&2; exit 1; fi
      case "$2" in debug|release) ;; *) echo 'Android mode must be debug or release.' >&2; exit 1 ;; esac
      build_args+=(--mode "$2"); shift 2 ;;
    --help) exec bash "$script_dir/build.sh" --help ;;
    *) echo "Unknown container argument: $1. Use scripts/build.sh --help." >&2; exit 1 ;;
  esac
done
for command in docker tar; do
  if ! command -v "$command" >/dev/null 2>&1; then echo "$command is required. See docs/INSTALLERS.md." >&2; exit 1; fi
done
build_uid=$(id -u)
build_gid=$(id -g)
if [[ "$build_uid" = 0 ]]; then echo 'Run as your regular user; use --sudo if Docker requires elevated access.' >&2; exit 1; fi
engine() {
  if $use_sudo; then sudo docker "$@"; else docker "$@"; fi
}
if ! engine info >/dev/null 2>&1; then
  echo 'Cannot access Docker. Start the daemon; if needed, rerun this script with --sudo.' >&2
  exit 1
fi
image_tag="research-workbench-$platform-builder:$build_uid-$build_gid"
engine_platform=()
# Google's Linux NDK/SDK toolchain and this pinned Flutter archive target x64.
# Docker Desktop can emulate this on ARM hosts; that host combination is untested.
if [[ "$platform" = android ]]; then engine_platform=(--platform linux/amd64); fi
if ! $skip_image; then
  engine build "${engine_platform[@]}" --target "$platform" --file "$script_dir/containers/Dockerfile" \
    --build-arg "BUILD_UID=$build_uid" --build-arg "BUILD_GID=$build_gid" \
    --tag "$image_tag" "$script_dir/containers"
fi
source_archive=$(mktemp "${TMPDIR:-/tmp}/research-$platform-source.XXXXXX")
trap 'rm -f "$source_archive"' EXIT
extra_sources=()
if [[ "$platform" = android ]]; then extra_sources=(mobile fixtures); fi
tar --create --gzip --file "$source_archive" --directory "$repo_dir" \
  --exclude=node_modules --exclude=target --exclude=dist --exclude=gen \
  --exclude=.git --exclude=.aws --exclude=.codex --exclude=.agents --exclude='.env*' \
  --exclude=.dart_tool --exclude=build --exclude=.gradle --exclude=jniLibs --exclude=local.properties \
  --exclude=.flutter-plugins-dependencies \
  Cargo.toml Cargo.lock package.json package-lock.json tsconfig.json vite.config.ts \
  index.html LICENSE src src-tauri crates assets scripts "${extra_sources[@]}"
mkdir -p "$repo_dir/artifacts/$platform"
engine run --rm --interactive "${engine_platform[@]}" \
  --mount "type=bind,source=$repo_dir/artifacts/$platform,target=/out" \
  "$image_tag" "${build_args[@]}" < "$source_archive"
