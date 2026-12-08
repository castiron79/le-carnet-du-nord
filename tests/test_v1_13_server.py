import importlib.util
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SERVER_PATH = ROOT / "home-assistant-addon" / "rootfs" / "app" / "server.py"


def load_server(data_dir: Path, recipes_dir: Path):
    os.environ["CARNET_DATA_DIR"] = str(data_dir)
    os.environ["CARNET_RECIPES_DIR"] = str(recipes_dir)
    os.environ["CARNET_WEB_DIR"] = str(ROOT / "home-assistant-addon" / "rootfs" / "app" / "www")
    spec = importlib.util.spec_from_file_location("carnet_server_v113", SERVER_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestV113Server(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.mod = load_server(base / "data", base / "recipes")
        self.mod.connect().close()
        self.mod.is_supervisor_peer = lambda _addr: True
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self.mod.Handler)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()

    def request(self, path, method="GET", body=None, headers=None):
        hdrs = dict(headers or {})
        raw = None
        if body is not None:
            raw = json.dumps(body).encode()
            hdrs.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=raw, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status, json.loads(resp.read().decode())
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read().decode())

    def test_quick_timer_definition(self):
        d = self.mod.timer_definition("quick:vila-kött:300")
        self.assertEqual(d["recipe_id"], "quick")
        self.assertEqual(d["timer_id"], "vila-kött")
        self.assertEqual(d["initial"], 300)
        self.assertEqual(d["title"], "Snabbtimer")
        self.assertEqual(d["label"], "Vila kött")
        self.assertIsNone(self.mod.timer_definition("quick:bad:5"))
        self.assertIsNone(self.mod.timer_definition("quick:bad:99999"))
        self.assertIsNone(self.mod.timer_definition("quick:INVALID:300"))

    def test_handbook_pins_roundtrip(self):
        status, data = self.request("/api/handbook-pins")
        self.assertEqual(status, 200)
        self.assertEqual(data, {"pins": {}})

        # Missing CSRF header rejected
        status, _ = self.request("/api/handbook-pins", method="POST", body={"entry_id": "bearnaise", "pinned": True})
        self.assertEqual(status, 403)

        # Pin entry
        status, data = self.request(
            "/api/handbook-pins",
            method="POST",
            body={"entry_id": "bearnaise", "pinned": True},
            headers={"X-Carnet-Request": "1"},
        )
        self.assertEqual(status, 201)
        self.assertEqual(data, {"ok": True})

        status, data = self.request("/api/handbook-pins")
        self.assertEqual(status, 200)
        self.assertEqual(data, {"pins": {"bearnaise": True}})

        # Unpin entry
        status, _ = self.request(
            "/api/handbook-pins",
            method="POST",
            body={"entry_id": "bearnaise", "pinned": False},
            headers={"X-Carnet-Request": "1"},
        )
        self.assertEqual(status, 201)
        status, data = self.request("/api/handbook-pins")
        self.assertEqual(data, {"pins": {}})


if __name__ == "__main__":
    unittest.main()
