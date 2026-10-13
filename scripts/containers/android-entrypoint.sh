#!/bin/sh
set -eu
tar --extract --gzip --no-same-owner --file - --directory /work
exec bash scripts/build-android.sh "$@"
