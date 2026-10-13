#!/usr/bin/env bash
set -euo pipefail
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_dir=$(dirname "$script_dir")
apk="$repo_dir/artifacts/android/universal/research-workbench-debug.apk"
device=''
while (($#)); do
  case "$1" in
    --apk|--device)
      if (($# < 2)); then echo "$1 requires a value." >&2; exit 1; fi
      if [[ "$1" = --apk ]]; then apk=$2; else device=$2; fi
      shift 2 ;;
    --help) echo 'Usage: bash scripts/install-android.sh [--device SERIAL] [--apk PATH]'; exit 0 ;;
    *) echo "Unknown install argument: $1" >&2; exit 1 ;;
  esac
done
if ! command -v adb >/dev/null 2>&1; then echo 'Install Android platform-tools (adb), then see docs/MOBILE.md.' >&2; exit 1; fi
if [[ ! -f "$apk" ]]; then echo "APK not found: $apk. Build it with bash scripts/build.sh android." >&2; exit 1; fi
devices=$(adb devices | awk 'NR>1 && $2=="device" { print $1 }')
if [[ -z "$device" ]]; then
  count=$(echo "$devices" | awk 'NF {n++} END {print n+0}')
  if [[ "$count" != 1 ]]; then echo 'Connect and authorize one Android device, or choose --device SERIAL. Run adb devices.' >&2; exit 1; fi
  device=$devices
fi
if ! echo "$devices" | awk -v selected="$device" '$0==selected {found=1} END {exit !found}'; then
  echo 'The selected device is not connected and authorized. Unlock it and accept USB debugging.' >&2; exit 1
fi
# Never uninstall automatically: replacing a compatible APK retains local data.
adb -s "$device" install -r "$apk"
adb -s "$device" shell am start -n org.researchworkbench.mobile/.MainActivity
