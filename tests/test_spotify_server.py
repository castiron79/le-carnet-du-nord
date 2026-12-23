import json
import os
from unittest.mock import patch
import test_ingress_server


class SpotifyTests(test_ingress_server.IngressServerTests):
    ENTITY = "media_player.spotifyplus_example"
    TARGET = "media_player.dining_speaker"
    DEVICE = "Dining"

    def configure_spotify(self):
        self.app.OPTIONS.write_text(
            json.dumps({
                "spotify_entity": self.ENTITY,
                "spotify_target_entity": self.TARGET,
                "spotify_device_name": self.DEVICE,
            }),
            encoding="utf-8",
        )

    def player(self, source="Dining", state="paused"):
        return {"state": state, "attributes": {"source": source, "source_list": ["Dining", "Living room"]}}

    def bridge(self, source="Dining", state="paused"):
        def request(path, data=None, timeout=15):
            if path == "states/" + self.ENTITY:
                return self.player(source, state)
            if path == "states/" + self.TARGET:
                return {"state": "paused"}
            return []
        return patch.object(self.app, "ha_request", side_effect=request)

    def test_disabled_by_default_when_unconfigured(self):
        port = self.serve("172.30.32.2")
        status, body, _ = self.request(port, "GET", "/api/spotify")
        self.assertEqual((status, json.loads(body)), (200, {"enabled": False, "state": "disabled"}))
        headers = {"Content-Type": "application/json", "X-Carnet-Request": "1"}
        status, body, _ = self.request(port, "POST", "/api/spotify", headers, '{"action":"play"}')
        self.assertEqual(status, 404)
        self.assertEqual(json.loads(body)["state"], "disabled")

    def test_target_only_pause_resume_and_transfer(self):
        self.configure_spotify()
        for source, state, action, service in (
            ("Dining", "playing", "pause", "player_media_pause"),
            ("Dining", "paused", "play", "player_media_resume"),
            ("Dining", "idle", "play", "player_transfer_playback"),
            ("Living room", "playing", "play", "player_transfer_playback"),
            ("Living room", "idle", "play", "player_transfer_playback"),
        ):
            with self.subTest(source=source, state=state, service=service), self.bridge(source, state) as request:
                self.assertEqual(self.app.command(action), ({"ok": True}, 200))
                path, data = request.call_args.args
                self.assertEqual(path, "services/spotifyplus/" + service)
                self.assertEqual(data["device_id"], self.DEVICE)
                self.assertEqual(data["entity_id"], self.ENTITY)
                if service == "player_transfer_playback":
                    self.assertIs(data["force_activate_device"], True)
                    self.assertEqual(data["delay"], 2)
                    self.assertEqual(request.call_args.kwargs.get("timeout"), 20)

    def test_idle_spotify_stays_ready_when_target_available(self):
        self.configure_spotify()
        with self.bridge("Living room", "idle"):
            self.assertEqual(self.app.status(), {"enabled": True, "state": "paused"})

    def test_pause_never_controls_other_room_and_play_is_idempotent(self):
        self.configure_spotify()
        for source, state, action in (("Living room", "playing", "pause"), ("Dining", "playing", "play")):
            with self.bridge(source, state) as request:
                self.app.command(action)
                self.assertFalse(any(c.args[0].startswith("services/") for c in request.call_args_list))

    def test_unavailable_and_failure_do_not_retry_or_leak(self):
        self.configure_spotify()
        with self.bridge(state="unavailable") as request:
            self.assertEqual(self.app.command("play")[1], 503)
            self.assertFalse(any(c.args[0].startswith("services/") for c in request.call_args_list))
        with patch.object(self.app, "ha_request", side_effect=OSError("secret token")) as request:
            result, code = self.app.command("play")
            self.assertEqual(code, 502)
            self.assertNotIn("secret", json.dumps(result))
            self.assertEqual(request.call_count, 1)
            self.assertEqual(self.app.status(), {"enabled": True, "state": "unavailable"})

    def test_route_guard_validation_and_status_allowlist(self):
        self.configure_spotify()
        port = self.serve("172.30.32.2")
        with self.bridge("Living room", "playing") as request:
            status, body, _ = self.request(port, "GET", "/api/spotify")
            self.assertEqual((status, json.loads(body)), (200, {"enabled": True, "state": "paused"}))
            self.assertEqual(self.request(port, "POST", "/api/spotify", body='{}')[0], 403)
            headers = {"Content-Type": "application/json", "X-Carnet-Request": "1"}
            self.assertEqual(self.request(port, "POST", "/api/spotify", headers, '{"action":"other"}')[0], 400)
            self.assertEqual(self.request(port, "POST", "/api/spotify", headers, '{"action":"pause","device_id":"Living room"}')[0], 200)
            self.assertFalse(any(c.args[0].startswith("services/") for c in request.call_args_list))

    def test_server_token_only_and_fixed_supervisor_url(self):
        self.configure_spotify()
        with patch.dict(os.environ, {"SUPERVISOR_TOKEN": "test-secret"}), patch.object(self.app.urllib.request, "urlopen") as open_url:
            open_url.return_value.__enter__.return_value.read.return_value = b'{}'
            self.app.ha_request("states/" + self.ENTITY)
            request = open_url.call_args.args[0]
            self.assertEqual(request.full_url, "http://supervisor/core/api/states/" + self.ENTITY)
            self.assertEqual(request.get_header("Authorization"), "Bearer test-secret")
