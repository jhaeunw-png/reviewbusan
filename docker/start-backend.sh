#!/bin/sh
set -eu
cd /app/backend

if [ "${INSTALL_CPU_TORCH:-0}" = "1" ]; then
    if ! ldconfig -p | grep -q 'libgomp.so.1'; then
        apt-get update
        apt-get install -y --no-install-recommends libgomp1
        rm -rf /var/lib/apt/lists/*
    fi
fi

if [ ! -x /opt/venv/bin/python ]; then
    python -m venv /opt/venv
fi
fingerprint="$(
    { sha256sum requirements*.txt; python -VV; printf '%s\n' "${INSTALL_CPU_TORCH:-0}"; } |
    sha256sum | cut -d ' ' -f 1
)"
stamp=/opt/venv/.docker-dependencies
if [ ! -f "$stamp" ] || [ "$(cat "$stamp")" != "$fingerprint" ]; then
    if [ "${INSTALL_CPU_TORCH:-0}" = "1" ]; then
        /opt/venv/bin/pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.2,<3"
    fi
    /opt/venv/bin/pip install -r requirements-docker.txt
    /opt/venv/bin/pip check
    printf '%s\n' "$fingerprint" > "$stamp"
fi

exec /opt/venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload --reload-dir /app/backend
