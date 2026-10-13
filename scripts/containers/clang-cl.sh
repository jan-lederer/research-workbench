#!/usr/bin/env bash
set -euo pipefail
# clang-cl treats leading '/' as a Windows option. Forward absolute Unix C/C++
# source paths to Clang's driver so cc-rs can detect the compiler and compile
# generated sources. Preserve every other argument, including output switches.
args=()
for argument in "$@"; do
  case "$argument" in
    /*.c|/*.C|/*.cc|/*.cpp|/*.cxx|/*.c++) args+=("/clang:$argument") ;;
    *) args+=("$argument") ;;
  esac
done
exec /usr/bin/clang --driver-mode=cl "${args[@]}"
