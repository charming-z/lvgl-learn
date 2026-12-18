#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-8769}"

echo "启动 F101 + VCU 硬件原理图实战教程: http://127.0.0.1:${PORT}"
echo "按 Ctrl+C 停止服务"
cd "${DIR}"
python3 -m http.server "${PORT}" --bind 127.0.0.1
