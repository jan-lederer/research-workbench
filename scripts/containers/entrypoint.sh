#!/bin/sh
set -eu
tar --extract --gzip --no-same-owner --file - --directory /work
case "$INSTALLER_PLATFORM" in
  linux) exec node scripts/build-installers.mjs linux "$@" ;;
  windows) exec node scripts/build-installers.mjs windows --cross "$@" ;;
  *) echo 'Invalid installer platform in builder image.' >&2; exit 1 ;;
esac
