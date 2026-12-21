#!/data/data/com.termux/files/usr/bin/bash
# Beendet den von start.sh gestarteten lokalen Server.
set -u

DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$DIR/server.pid"

if [ ! -f "$PID_FILE" ]; then
  echo "Kein laufender Server gefunden (keine server.pid)."
  exit 0
fi

PID="$(cat "$PID_FILE" 2>/dev/null || true)"
if [ -n "${PID:-}" ] && kill -0 "$PID" 2>/dev/null; then
  kill "$PID" 2>/dev/null || true
  echo "Server beendet (PID $PID)."
else
  echo "Server lief nicht mehr."
fi
rm -f "$PID_FILE"
