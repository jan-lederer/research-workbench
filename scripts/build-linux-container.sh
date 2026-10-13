#!/usr/bin/env bash
# Compatibility alias; use scripts/build.sh linux for new workflows.
set -euo pipefail
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec bash "$script_dir/build.sh" linux "$@"
