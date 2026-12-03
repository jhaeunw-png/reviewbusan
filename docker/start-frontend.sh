#!/bin/sh
set -eu
cd /app/frontend

# Keep container dependencies separate from host node_modules.
fingerprint="$(sha256sum package.json package-lock.json | sha256sum | cut -d ' ' -f 1)"
stamp=node_modules/.docker-dependencies
if [ ! -x node_modules/.bin/vite ] || [ ! -f "$stamp" ] || [ "$(cat "$stamp")" != "$fingerprint" ]; then
    npm ci
    printf '%s\n' "$fingerprint" > "$stamp"
fi

exec npm run dev -- --host 0.0.0.0 --port "${DEV_PORT:-5173}" --strictPort
