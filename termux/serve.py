#!/usr/bin/env python3
"""Kleiner lokaler HTTP-Server für die PWA (nur Standardbibliothek).

Wird von start.sh in Termux gestartet und liefert den Inhalt von dist/
unter http://localhost:<port>/ aus. Setzt die richtigen MIME-Typen und
Cache-Header für Service Worker, Manifest und gehashte Assets.
"""
from __future__ import annotations

import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
DEFAULT_PORT = 8080
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(BASE_DIR, "dist")


class AppHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def end_headers(self) -> None:
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html", "/manifest.webmanifest") or path.endswith("/sw.js"):
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        elif path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        # Ruhiger Betrieb: nur Fehler ins Log schreiben.
        if args and str(args[1]).startswith(("4", "5")):
            sys.stderr.write("%s - %s\n" % (self.address_string(), format % args))


def main() -> None:
    port = DEFAULT_PORT
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            sys.exit("Ungültiger Port")
    if not os.path.isfile(os.path.join(ROOT, "index.html")):
        sys.exit("dist/index.html fehlt – bitte das vollständige Paket entpacken.")

    handler = partial(AppHandler, directory=ROOT)
    try:
        server = ThreadingHTTPServer((HOST, port), handler)
    except OSError as error:
        sys.exit(f"Port {port} ist belegt oder nicht verfügbar: {error}")
    server.daemon_threads = True

    print(f"Jahresurlaub-Planer läuft auf http://localhost:{port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
