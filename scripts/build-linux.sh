#!/bin/sh
set -eu
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js 22+ is required. Install it and add node to PATH.' >&2
  exit 1
fi
exec node "$script_dir/build-installers.mjs" linux "$@"
