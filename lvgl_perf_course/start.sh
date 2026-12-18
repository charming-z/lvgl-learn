#!/usr/bin/env bash
# 一键启动 F101 LVGL 9 性能优化实战教程本地预览服务
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${1:-8770}"

echo "============================================================"
echo "  F101 LVGL 9 性能优化实战教程"
echo "  本地访问地址: http://127.0.0.1:${PORT}/"
echo "  目录: ${DIR}"
echo "  按 Ctrl+C 停止服务"
echo "============================================================"

if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "http://127.0.0.1:${PORT}/") >/dev/null 2>&1 &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "http://127.0.0.1:${PORT}/") >/dev/null 2>&1 &
fi

exec python3 -m http.server "${PORT}" --bind 127.0.0.1 --directory "${DIR}"
