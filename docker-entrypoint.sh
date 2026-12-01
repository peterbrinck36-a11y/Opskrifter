#!/bin/sh
# Fix ownership of the bind-mounted data directory, then drop privileges.
set -eu

DATA_DIR="${DATA_DIR:-/app/data}"

mkdir -p "$DATA_DIR/images"

if [ "$(id -u)" = "0" ]; then
  chown -R nextjs:nodejs "$DATA_DIR"
  exec gosu nextjs "$@"
fi

exec "$@"
