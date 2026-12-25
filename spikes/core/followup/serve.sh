#!/bin/sh
# sh followup/serve.sh <start|dev|stop> [dir]  — one server on port 3100, stopped by PID.
P="${TMPDIR:-/tmp}/gy-verify.pid"
D="${2:-.}"
case "$1" in
stop) [ -f "$P" ] && kill "$(cat "$P")" 2>/dev/null; rm -f "$P"; sleep 1; lsof -iTCP:3100 -sTCP:LISTEN || echo "port 3100 free" ;;
start|dev) cd "$D" || exit 1; node node_modules/next/dist/bin/next "$1" -p 3100 > "${TMPDIR:-/tmp}/gy-verify.log" 2>&1 & echo $! > "$P"
  i=0; until curl -so /dev/null http://localhost:3100/en; do i=$((i+1)); [ $i -gt 150 ] && exit 1; sleep 0.2; done; echo "up pid $(cat "$P")" ;;
esac
