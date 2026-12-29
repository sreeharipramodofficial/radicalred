import json
import socket
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = 8765
BASE_DIR = Path(__file__).resolve().parent
PROJECT_FILE = BASE_DIR / "shared_project.json"

LOCK = threading.Lock()
CLIENTS = {}  # name -> { lastSeen, section }
ACTIVITY = []  # recent edit strings
MMO_PLAYERS = {}  # pid -> player dict
MMO_BATTLES = {}  # bid -> battle dict


def get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def load_project() -> dict:
    if PROJECT_FILE.exists():
        try:
            return json.loads(PROJECT_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"version": 0, "state": None, "updatedBy": None, "updatedAt": 0}


def save_project(proj: dict) -> None:
    PROJECT_FILE.write_text(json.dumps(proj, separators=(",", ":")), encoding="utf-8")


def merge_section(current: dict, patch: dict) -> dict:
    """Merge partial section updates (zones/trainers/marts by id, or starters/shiny) without clobbering other collaborators."""
    if current is None:
        return patch

    out = dict(current)
    for key in ("starters", "regionalStarters", "shinyDenominator", "shinyCharm", "customMoves", "keyStoneSource", "enabledMegas"):
        if key in patch:
            out[key] = patch[key]

    if "learnsets" in patch and isinstance(patch["learnsets"], dict):
        merged_ls = dict(out.get("learnsets") or {})
        merged_ls.update(patch["learnsets"])
        out["learnsets"] = merged_ls

    for list_key in ("zones", "trainers", "marts", "mapItems"):
        if list_key in patch and isinstance(patch[list_key], list):
            if patch.get("_replace_" + list_key):
                out[list_key] = patch[list_key]
            else:
                existing = {item["id"]: item for item in out.get(list_key, []) if "id" in item}
                order = [item["id"] for item in out.get(list_key, []) if "id" in item]
                for item in patch[list_key]:
                    iid = item.get("id")
                    if not iid:
                        continue
                    if iid not in existing:
                        order.insert(0, iid)
                    existing[iid] = item
                out[list_key] = [existing[iid] for iid in order if iid in existing]
                if f"_deleted_{list_key}" in patch:
                    deleted = set(patch[f"_deleted_{list_key}"])
                    out[list_key] = [x for x in out[list_key] if x.get("id") not in deleted]
    return out


class CollabHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format, *args):
        pass  # Keep server output clean

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _send_json(self, obj: dict, status: int = 200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/mmo":
            with LOCK:
                now = time.time()
                for k in list(MMO_PLAYERS.keys()):
                    if now - MMO_PLAYERS[k].get("lastSeen", 0) > 30:
                        del MMO_PLAYERS[k]
                qs = urlparse(self.path).query
                my_id = ""
                for part in qs.split("&"):
                    if part.startswith("id="):
                        my_id = part[3:]
                my_battles = [b for b in MMO_BATTLES.values() if b["p1"]["id"] == my_id or b["p2"]["id"] == my_id]
                self._send_json({"cloudEnabled": True, "players": list(MMO_PLAYERS.values()), "battles": my_battles})
            return
        if parsed.path == "/api/state":
            with LOCK:
                proj = load_project()
                now = time.time()
                active = [
                    {"name": k, "section": v.get("section", "starters")}
                    for k, v in CLIENTS.items()
                    if now - v.get("lastSeen", 0) < 15
                ]
                self._send_json({
                    "version": proj.get("version", 0),
                    "state": proj.get("state"),
                    "updatedBy": proj.get("updatedBy"),
                    "activity": ACTIVITY[-6:],
                    "collaborators": active,
                    "lanUrl": f"http://{get_local_ip()}:{PORT}",
                })
            return
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json({"error": "Invalid JSON"}, 400)
            return

        if parsed.path == "/api/mmo":
            action = payload.get("action", "sync")
            pid = str(payload.get("id", ""))[:40]
            now = time.time()
            with LOCK:
                for k in list(MMO_PLAYERS.keys()):
                    if now - MMO_PLAYERS[k].get("lastSeen", 0) > 30:
                        del MMO_PLAYERS[k]
                if action == "sync" and pid:
                    prev = MMO_PLAYERS.get(pid, {})
                    MMO_PLAYERS[pid] = {
                        "id": pid,
                        "name": str(payload.get("name") or prev.get("name") or "Red")[:20],
                        "avatar": "green" if payload.get("avatar") == "green" else "red",
                        "x": payload.get("x", prev.get("x", 15)),
                        "y": payload.get("y", prev.get("y", 67)),
                        "dir": payload.get("dir", prev.get("dir", "down")),
                        "zoneName": str(payload.get("zoneName") or prev.get("zoneName") or "Pallet Town")[:40],
                        "party": (payload.get("party") or prev.get("party") or [])[:6],
                        "lastSeen": now,
                    }
                    my_battles = [b for b in MMO_BATTLES.values() if b["p1"]["id"] == pid or b["p2"]["id"] == pid]
                    self._send_json({"cloudEnabled": True, "players": list(MMO_PLAYERS.values()), "battles": my_battles})
                elif action == "leave" and pid:
                    MMO_PLAYERS.pop(pid, None)
                    self._send_json({"ok": True})
                else:
                    self._send_json({"cloudEnabled": True, "players": list(MMO_PLAYERS.values()), "battles": []})
            return

        if parsed.path == "/api/heartbeat":
            name = (payload.get("name") or "Guest").strip()[:24]
            section = payload.get("section") or "starters"
            with LOCK:
                CLIENTS[name] = {"lastSeen": time.time(), "section": section}
            self._send_json({"ok": True})
            return

        if parsed.path == "/api/sync":
            user = (payload.get("user") or "Guest").strip()[:24]
            note = (payload.get("note") or "updated project").strip()[:80]
            patch = payload.get("patch") or {}
            with LOCK:
                CLIENTS[user] = {"lastSeen": time.time(), "section": payload.get("section", "starters")}
                proj = load_project()
                if payload.get("init") and proj.get("state") is not None:
                    # Do not overwrite existing shared project on init
                    self._send_json({"version": proj["version"], "state": proj["state"]})
                    return
                if payload.get("fullReset"):
                    new_state = patch
                else:
                    new_state = merge_section(proj.get("state"), patch)
                proj["version"] = proj.get("version", 0) + 1
                proj["state"] = new_state
                proj["updatedBy"] = user
                proj["updatedAt"] = time.time()
                save_project(proj)
                ACTIVITY.append(f"{user}: {note}")
                if len(ACTIVITY) > 20:
                    del ACTIVITY[:-20]
                self._send_json({"version": proj["version"], "state": proj["state"]})
            return

        self._send_json({"error": "Not found"}, 404)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), CollabHandler)
    print(f"Collab server running on http://localhost:{PORT} and http://{get_local_ip()}:{PORT}")
    server.serve_forever()
