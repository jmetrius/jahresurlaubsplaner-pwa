#!/data/data/com.termux/files/usr/bin/bash
# Startet den lokalen Server (falls nötig) und öffnet die PWA im Browser.
set -u

DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=8080
URL="http://localhost:$PORT/"
PID_FILE="$DIR/server.pid"
LOG_FILE="$DIR/server.log"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python fehlt. Bitte zuerst in Termux ausführen: pkg install python"
  exit 1
fi

if [ ! -f "$DIR/dist/index.html" ]; then
  echo "dist/index.html fehlt. Bitte das vollständige Paket entpacken."
  exit 1
fi

server_running() {
  python3 - "$PORT" <<'PY'
import socket
import sys

sock = socket.socket()
sock.settimeout(0.4)
try:
    sys.exit(0 if sock.connect_ex(("127.0.0.1", int(sys.argv[1]))) == 0 else 1)
finally:
    sock.close()
PY
}

if ! server_running; then
  nohup python3 "$DIR/serve.py" "$PORT" >"$LOG_FILE" 2>&1 &
  echo $! >"$PID_FILE"
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    if server_running; then
      break
    fi
    sleep 0.25
  done
fi

if server_running; then
  echo "Jahresurlaub-Planer läuft auf $URL"
  if command -v termux-open-url >/dev/null 2>&1; then
    termux-open-url "$URL" >/dev/null 2>&1 &
  else
    echo "Bitte diese Adresse in Chrome öffnen: $URL"
  fi
else
  echo "Server konnte nicht gestartet werden. Protokoll: $LOG_FILE"
  tail -n 7 "$LOG_FILE" 2>/dev/null || true
  exit 1
fi
