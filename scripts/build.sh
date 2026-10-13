#!/usr/bin/env bash
set -euo pipefail
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
platform=${1:-}
if [[ -z "$platform" || "$platform" = --help ]]; then
  cat <<'HELP'
Usage: bash scripts/build.sh <windows|linux|macos|android> [options]
Linux/macOS hosts: windows, linux and android use Docker; macos builds natively.
  --native             Build on the matching OS with local Node/Rust/native SDKs
  --target TRIPLE      Choose an architecture (Windows Docker: x86_64 only)
  --bundles FORMATS    Comma-separated bundles (Windows defaults to nsis)
  --check-only         Check prerequisites without compiling the application
  --sudo               Run Docker through sudo, keeping your file ownership
  --skip-image-build   Reuse an existing Docker builder image
  --skip-install       Native builds only: reuse installed npm dependencies
  --mode debug|release Android only: choose development APK mode (default debug)
Output: artifacts/<platform>/<target-triple>/<format>/
See docs/INSTALLERS.md for supported hosts and runtime requirements.
HELP
  exit 0
fi
shift
case "$platform" in windows|linux|macos|android) ;; *) echo "Unknown platform: $platform" >&2; exit 1 ;; esac
native=false
args=()
for argument in "$@"; do
  if [[ "$argument" = --native ]]; then native=true; else args+=("$argument"); fi
done
if [[ "$platform" = macos ]]; then native=true; fi
if $native; then
  if [[ "$platform" = android ]]; then exec bash "$script_dir/build-android.sh" "${args[@]}"; fi
  if ! command -v node >/dev/null 2>&1; then echo 'Native builds require Node.js 22+.' >&2; exit 1; fi
  if [[ "$platform" = windows && ! " ${args[*]} " =~ ' --bundles ' ]]; then args+=(--bundles nsis); fi
  exec node "$script_dir/build-installers.mjs" "$platform" "${args[@]}"
fi
exec bash "$script_dir/build-container.sh" "$platform" "${args[@]}"
