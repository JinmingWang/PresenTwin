#!/usr/bin/env python3
"""Open the PresenTwin library beside this launcher in the default browser."""
import errno
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import secrets
import tempfile
import threading
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent
WORKSPACE = hashlib.sha256(os.fsencode(ROOT)).hexdigest()
TOKEN = secrets.token_urlsafe(32)


def workspace_path(relative):
    if not isinstance(relative, str) or any(c in relative for c in (":", "\\", "\x00")):
        raise ValueError("Invalid workspace path.")
    parts = relative.removeprefix("./").split("/")
    if any(not part or part.startswith(".") for part in parts):
        raise ValueError("Choose a path inside the app folder.")
    path = ROOT.joinpath(*parts)
    if path.resolve() != path:
        raise ValueError("Choose a path without symbolic links.")
    return path


def save_json(path, data):
    if path == ROOT / "settings.json":
        workspace_path(data["projectFolder"])
    else:
        settings = json.loads((ROOT / "settings.json").read_text(encoding="utf-8"))
        folder = workspace_path(settings["projectFolder"])
        if path.suffix.lower() != ".json" or not path.is_relative_to(folder):
            # Settings can initialize a new library before switching to it.
            if path.name != "projects.json" or path.parent == ROOT or path.exists() or data != []:
                raise ValueError("Save project JSON inside the configured project folder.")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile("w", dir=path.parent, encoding="utf-8", delete=False) as file:
            temporary = Path(file.name)
            json.dump(data, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
        if path.exists():
            temporary.chmod(path.stat().st_mode & 0o777)
        os.replace(temporary, path)
    finally:
        if temporary:
            temporary.unlink(missing_ok=True)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, data=b"", mime="text/plain; charset=utf-8", **headers):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        for key, value in headers.items():
            self.send_header(key, str(value))
        self.end_headers()
        self.wfile.write(data)

    def trusted_host(self):
        return self.headers.get("Host") == self.server.address

    def do_GET(self):
        if not self.trusted_host():
            return self.reply(403)
        route = urlsplit(self.path).path
        if route == "/identity":
            return self.reply(200, WORKSPACE.encode())
        if route == "/session" and self.headers.get("Sec-Fetch-Site") == "same-origin":
            return self.keep_open()
        if route not in ("/", "/PresenTwin.html"):
            return self.reply(404)
        with self.server.state_lock:
            self.server.last_used = time.monotonic()
        try:
            page = (ROOT / "PresenTwin.html").read_bytes()
        except OSError as error:
            return self.reply(500, str(error).encode())
        meta = f'<meta name="presentwin-local" content="{TOKEN}">'.encode()
        self.reply(200, page.replace(b"<head>", b"<head>" + meta, 1), "text/html; charset=utf-8")

    def keep_open(self):
        # A browser connection keeps an idle editor alive, even in a background tab.
        with self.server.state_lock:
            self.server.sessions += 1
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            while True:
                self.wfile.write(b": open\n\n")
                self.wfile.flush()
                time.sleep(10)
        except OSError:
            pass
        finally:
            with self.server.state_lock:
                self.server.sessions -= 1
                self.server.last_used = time.monotonic()

    def do_POST(self):
        if (not self.trusted_host() or self.headers.get("Origin") != "http://" + self.server.address
                or self.headers.get("X-PresenTwin-Key") != TOKEN):
            return self.reply(403)
        try:
            size = int(self.headers["Content-Length"])
            if size < 0:
                raise ValueError("Invalid request length.")
            request = json.loads(self.rfile.read(size))
            name = request["path"]
            path = ROOT if self.path == "/list" and name == "" else workspace_path(name)
            if self.path == "/read":
                with path.open("rb") as file:
                    data = file.read()
                    modified = os.fstat(file.fileno()).st_mtime_ns // 1000000
                mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
                return self.reply(200, data, mime, **{"X-Modified": modified})
            if self.path == "/list":
                entries = [{"name": child.name, "kind": "directory" if child.is_dir() else "file"}
                           for child in path.iterdir() if not child.name.startswith(".") and not child.is_symlink()
                           and (child.is_dir() or child.suffix.lower() in (".htm", ".html"))]
                return self.reply(200, json.dumps(entries).encode(), "application/json")
            if self.path == "/save":
                with self.server.save_lock:
                    save_json(path, request["data"])
                return self.reply(204)
            self.reply(404)
        except FileNotFoundError:
            self.reply(404, b"File or folder not found.")
        except (ValueError, KeyError, TypeError, OSError) as error:
            self.reply(400, str(error).encode())


class WorkspaceServer(ThreadingHTTPServer):
    def __init__(self, port):
        super().__init__(("127.0.0.1", port), Handler)
        self.address = f"127.0.0.1:{port}"
        self.sessions = 0
        self.last_used = time.monotonic()
        self.state_lock = threading.Lock()
        self.save_lock = threading.Lock()
        self.timeout = 2


def main():
    # A stable origin preserves browser-held external source handles on later launches.
    start = int(WORKSPACE[:8], 16) % 20000 + 20000
    for port in range(start, start + 100):
        url = f"http://127.0.0.1:{port}"
        try:
            server = WorkspaceServer(port)
        except OSError as error:
            if error.errno != errno.EADDRINUSE:
                raise
            try:
                with urlopen(url + "/identity", timeout=1) as response:
                    if response.read(65) == WORKSPACE.encode():
                        webbrowser.open(url)
                        return
            except (OSError, URLError):
                pass
            continue
        with server:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
            while True:
                server.handle_request()
                with server.state_lock:
                    if not server.sessions and time.monotonic() - server.last_used > 90:
                        return
        return
    raise RuntimeError("Could not open a local port for PresenTwin.")


if __name__ == "__main__":
    main()
