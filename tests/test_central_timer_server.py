import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch
import test_ingress_server as ingress


class CentralTimerServerTests(unittest.TestCase):
    setUp = ingress.IngressServerTests.setUp
    serve = ingress.IngressServerTests.serve
    request = ingress.IngressServerTests.request

    def enable(self):
        definitions={'recipe:test:10':{'recipe_id':'recipe','timer_id':'test','initial':10,'title':'Test','label':'Koka','step':1}}
        self.engine=self.app.TimerEngine(self.app.DB,definitions.get)
        self.app.TIMER_ENGINE=self.engine
        self.addCleanup(self.engine.close)

    def test_routes_persist_commands_and_request_result(self):
        self.enable()
        port=self.serve('172.30.32.2')
        data={'key':'recipe:test:10','action':'start','revision':0,'request_id':'test-request-123'}
        headers={'Content-Type':'application/json','X-Carnet-Request':'1'}
        self.assertEqual(self.request(port,'POST','/api/timers',body=json.dumps(data))[0],403)
        self.assertEqual(self.request(port,'POST','/api/timers',headers,json.dumps(data))[0],200)
        status,body,_=self.request(port,'GET','/api/timer-requests/test-request-123')
        self.assertEqual(status,200)
        self.assertTrue(json.loads(body)['found'])
        view=json.loads(self.request(port,'GET','/api/timers')[1])
        self.assertEqual(view['timers'][0]['status'],'running')
        self.assertEqual(len(view['timers']),1)
        self.assertEqual(self.request(port,'POST','/api/timers',headers,json.dumps(data))[0],200)
        self.assertEqual(self.request(port,'POST','/api/timers',headers,json.dumps({**data,'request_id':'test-stale-123'}))[0],409)
        self.assertEqual(self.request(port,'GET','/api/timer-requests/invalid')[0],400)

    def test_untrusted_transport_cannot_reach_timer_engine(self):
        port=self.serve()
        self.enable()
        with patch.object(self.engine,'view',side_effect=AssertionError('read timer')):
            self.assertEqual(self.request(port,'GET','/api/timers')[0],403)

    def test_health_reports_dead_scheduler(self):
        self.enable()
        port=self.serve('172.30.32.2')
        status,body,_=self.request(port,'GET','/health')
        self.assertEqual(status,503)
        self.assertFalse(json.loads(body)['timers']['ok'])

    def test_soup_and_sauce_step_timers_resolve_via_api(self):
        (self.app.ROOT / "soups-data.json").write_text(json.dumps({
            "soups": [{
                "id": "klassisk-tomatsoppa",
                "title": "Klassisk tomatsoppa",
                "recipe": {
                    "steps": ["Steg 1", "Steg 2"],
                    "timers": [{"id": "svetta-lok", "step": 1, "label": "Svetta gul lök", "seconds": 300}],
                },
            }],
        }), encoding="utf-8")
        (self.app.ROOT / "handbook-data.json").write_text(json.dumps({
            "savoir": [],
            "sauces": [{
                "id": "bearnaise",
                "title": "Sauce Béarnaise",
                "recipe": {
                    "steps": ["Steg 1", "Steg 2"],
                    "timers": [{"id": "reducera-bas", "step": 2, "label": "Koka reduktionen", "seconds": 180}],
                },
            }],
        }), encoding="utf-8")
        engine = self.app.TimerEngine(self.app.DB, self.app.timer_definition)
        self.app.TIMER_ENGINE = engine
        self.addCleanup(engine.close)
        port = self.serve("172.30.32.2")
        headers = {"Content-Type": "application/json", "X-Carnet-Request": "1"}

        soup_req = {"key": "soup-klassisk-tomatsoppa:svetta-lok:300", "action": "start", "revision": 0, "request_id": "soup-timer-req-1"}
        sauce_req = {"key": "sauce-bearnaise:reducera-bas:180", "action": "start", "revision": 0, "request_id": "sauce-timer-req-1"}
        missing_req = {"key": "soup-klassisk-tomatsoppa:okand:300", "action": "start", "revision": 0, "request_id": "soup-timer-miss-1"}

        self.assertEqual(self.request(port, "POST", "/api/timers", headers, json.dumps(soup_req))[0], 200)
        self.assertEqual(self.request(port, "POST", "/api/timers", headers, json.dumps(sauce_req))[0], 200)
        self.assertEqual(self.request(port, "POST", "/api/timers", headers, json.dumps(missing_req))[0], 404)

        view = json.loads(self.request(port, "GET", "/api/timers")[1])
        by_key = {item["key"]: item for item in view["timers"]}
        self.assertEqual(by_key["soup-klassisk-tomatsoppa:svetta-lok:300"]["title"], "Klassisk tomatsoppa")
        self.assertEqual(by_key["soup-klassisk-tomatsoppa:svetta-lok:300"]["label"], "Svetta gul lök")
        self.assertEqual(by_key["sauce-bearnaise:reducera-bas:180"]["title"], "Sauce Béarnaise")
        self.assertEqual(by_key["sauce-bearnaise:reducera-bas:180"]["label"], "Koka reduktionen")


class AlarmAssetTests(unittest.TestCase):
    def setUp(self):
        file=Path(__file__).resolve().parents[1]/'home-assistant-addon/rootfs/app/timer_alarm.py'
        spec=importlib.util.spec_from_file_location('alarm_asset_test',file)
        self.module=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)

    def test_asset_installs_atomically_and_preserves_unexpected_file(self):
        import tempfile
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'timer-alarm-v1.mp3'
            target.write_bytes(b'previous-file')
            self.module.install_sound(destination=folder)
            self.assertTrue(list(Path(folder).glob('*.before-*.mp3')))
            before=target.stat().st_mtime_ns
            self.module.install_sound(destination=folder)
            self.assertEqual(target.stat().st_mtime_ns,before)

    def test_mp3_duration_and_manifest_checksum(self):
        import hashlib
        folder=Path(__file__).resolve().parents[1]/'home-assistant-addon/rootfs/app/media'
        manifest=json.loads((folder/'timer-alarm-v1.json').read_text())
        data=(folder/manifest['file']).read_bytes()
        self.assertEqual(hashlib.sha256(data).hexdigest(),manifest['sha256'])
        # Validate every MPEG-1 Layer III CBR frame, including encoder padding.
        offset=frames=0
        while offset<len(data):
            header=int.from_bytes(data[offset:offset+4],'big')
            self.assertEqual(header>>21,0x7ff)
            self.assertEqual((header>>19)&3,3)  # MPEG-1
            self.assertEqual((header>>17)&3,1)  # Layer III
            self.assertEqual((header>>12)&15,9) # 128 kbps
            self.assertEqual((header>>10)&3,0)  # 44100 Hz
            offset+=int(144*128000/44100)+((header>>9)&1)
            frames+=1
        self.assertEqual(offset,len(data))
        self.assertLessEqual(frames*1152/44100,30)
        self.assertGreater(frames*1152/44100,28)

    def test_alarm_bridge_visual_mode_without_speakers(self):
        calls = []
        bridge = self.module.AlarmBridge(
            lambda path, data=None, timeout=3: calls.append((path, data)) or {},
            get_settings=lambda: {"speakers": [], "volume": 45},
            poll_timeout=0.05,
            poll_interval=0.01,
            stop_retries=1,
            stop_delay=0.0,
        )
        self.assertTrue(bridge.ready())
        res = bridge.start("a" * 32, 9999999999.0)
        self.assertEqual(res, {"mode": "visual", "speakers": {}})
        self.assertEqual(calls, [])
        self.assertTrue(bridge.active("a" * 32))
        stop_res = bridge.stop("a" * 32)
        self.assertEqual(stop_res, {"stop_sent": True, "stopped": []})
        self.assertFalse(bridge.active("a" * 32))

    def test_alarm_bridge_multi_speaker_dispatch_and_scoped_stop(self):
        calls = []
        states = {
            "media_player.hall": {"state": "idle", "attributes": {}},
            "media_player.dining": {"state": "playing", "attributes": {"media_title": "Annan musik", "media_content_id": "https://example.com/song.mp3"}},
        }

        def fake_request(path, data=None, timeout=3):
            calls.append((path, data))
            if path.startswith("states/"):
                return dict(states[path.removeprefix("states/")])
            if path == "services/media_player/play_media":
                eid = data["entity_id"]
                if eid == "media_player.hall":
                    states[eid] = {"state": "playing", "attributes": {"media_content_id": data["media_content_id"], "media_title": data["extra"]["title"]}}
                return []
            if path == "services/media_player/media_stop":
                eid = data["entity_id"]
                states[eid] = {"state": "idle", "attributes": {}}
                return []
            return []

        bridge = self.module.AlarmBridge(
            fake_request,
            get_settings=lambda: {"speakers": ["media_player.hall", "media_player.dining"], "volume": 60},
            poll_timeout=0.05,
            poll_interval=0.01,
            stop_retries=2,
            stop_delay=0.0,
        )
        self.assertTrue(bridge.ready())
        result = bridge.start("b" * 32, 9999999999.0)
        self.assertEqual(result["mode"], "audio")
        self.assertEqual(result["speakers"]["media_player.hall"], "start_observed")
        play_calls = [data for path, data in calls if path == "services/media_player/play_media"]
        self.assertEqual(len(play_calls), 2)
        self.assertEqual(play_calls[0]["media_content_id"], "media-source://media_source/local/le-carnet/timer-alarm-v1.mp3")
        vol_calls = [data for path, data in calls if path == "services/media_player/volume_set"]
        self.assertTrue(all(v["volume_level"] == 0.6 for v in vol_calls))

        stop_res = bridge.stop("b" * 32)
        self.assertTrue(stop_res["stop_sent"])
        # media_player.hall was playing our alarm and gets stopped; media_player.dining was playing other music and is NOT stopped.
        self.assertEqual(stop_res["stopped"], ["media_player.hall"])
        stop_calls = [data["entity_id"] for path, data in calls if path == "services/media_player/media_stop"]
        self.assertEqual(stop_calls, ["media_player.hall"])

    def test_alarm_bridge_parallel_multi_room_and_partial_offline(self):
        import threading
        barrier = threading.Barrier(2, timeout=1.5)
        played = []
        lock = threading.Lock()

        def parallel_request(path, data=None, timeout=3):
            if path.startswith("states/"):
                return {"state": "idle", "attributes": {}}
            if path == "services/media_player/play_media":
                barrier.wait()
                with lock:
                    played.append(data["entity_id"])
            return []

        bridge = self.module.AlarmBridge(
            parallel_request,
            get_settings=lambda: {"speakers": ["media_player.kok", "media_player.vardagsrum"], "volume": 50},
            poll_timeout=0.02,
            poll_interval=0.01,
            stop_retries=1,
            stop_delay=0.0,
        )
        res = bridge.start("c" * 32, 9999999999.0)
        self.assertEqual(res["mode"], "audio")
        self.assertEqual(set(played), {"media_player.kok", "media_player.vardagsrum"})

        # Partial offline: first speaker errors (404), second speaker still reports ready and plays
        def partial_request(path, data=None, timeout=3):
            if path == "states/media_player.kok":
                raise OSError("404 Not Found")
            if path == "states/media_player.vardagsrum":
                return {"state": "idle", "attributes": {}}
            return []

        bridge2 = self.module.AlarmBridge(
            partial_request,
            get_settings=lambda: {"speakers": ["media_player.kok", "media_player.vardagsrum"], "volume": 50},
            poll_timeout=0.02,
            poll_interval=0.01,
            stop_retries=1,
            stop_delay=0.0,
        )
        self.assertTrue(bridge2.ready())
        res2 = bridge2.start("d" * 32, 9999999999.0)
        self.assertEqual(res2["speakers"]["media_player.kok"], "status_unavailable")
        self.assertEqual(res2["speakers"]["media_player.vardagsrum"], "dispatched")

    def test_codebase_has_no_hardcoded_personal_entities_or_addon_config_map(self):
        project = Path(__file__).resolve().parents[1]
        self.assertFalse((project / "home-assistant-addon/ha/timer-alarm.json").exists())
        forbidden = ("bo_thysell", "big_speaker", "kitchen_speaker", "media_player.kitchen", "addon_config:rw")
        for folder in (project / "app", project / "home-assistant-addon"):
            for file in folder.rglob("*"):
                if not file.is_file() or file.name == "CHANGELOG.md":
                    continue
                if file.suffix not in (".py", ".ts", ".tsx", ".mjs", ".js", ".css", ".yaml", ".yml", ".json", ".md", ".html"):
                    continue
                text = file.read_text(encoding="utf-8", errors="ignore")
                for token in forbidden:
                    self.assertNotIn(token, text, f"Förbjuden hårdkodning '{token}' hittades i {file.relative_to(project)}")


class AudioApiServerTests(unittest.TestCase):
    setUp = ingress.IngressServerTests.setUp
    serve = ingress.IngressServerTests.serve
    request = ingress.IngressServerTests.request

    def test_audio_get_save_validation_and_preview(self):
        port = self.serve("172.30.32.2")
        headers = {"Content-Type": "application/json", "X-Carnet-Request": "1"}
        ha_states = [
            {"entity_id": "media_player.living_room", "state": "idle", "attributes": {"friendly_name": "Vardagsrum"}},
            {"entity_id": "media_player.bedroom", "state": "unavailable", "attributes": {"friendly_name": "Sovrum"}},
            {"entity_id": "media_player.spotifyplus_demo", "state": "idle", "attributes": {"friendly_name": "Spotify"}},
            {"entity_id": "light.hall", "state": "on", "attributes": {"friendly_name": "Hall"}},
        ]
        calls = []

        def fake_ha(path, data=None, timeout=15):
            calls.append((path, data))
            if path == "states":
                return ha_states
            if path == "states/media_player.living_room":
                return {"state": "playing", "attributes": {"media_content_id": "media-source://media_source/local/le-carnet/timer-alarm-v1.mp3", "media_title": "Le Carnet timerlarm"}}
            return []

        with patch.object(self.app, "ha_request", side_effect=fake_ha):
            status, body, _ = self.request(port, "GET", "/api/audio")
            self.assertEqual(status, 200)
            payload = json.loads(body)
            self.assertTrue(payload["haAvailable"])
            self.assertEqual([d["entity_id"] for d in payload["devices"]], ["media_player.bedroom", "media_player.living_room"])
            self.assertEqual(payload["speakers"], [])
            self.assertEqual(payload["volume"], 45)

            # Missing CSRF header rejected
            self.assertEqual(self.request(port, "POST", "/api/audio", {"Content-Type": "application/json"}, json.dumps({"action": "save", "speakers": [], "volume": 50}))[0], 403)

            # Rejects Spotify entity, invalid entity, and boolean volume
            for bad in (
                {"action": "save", "speakers": ["media_player.spotifyplus_demo"], "volume": 50},
                {"action": "save", "speakers": ["light.hall"], "volume": 50},
                {"action": "save", "speakers": ["media_player.living_room"], "volume": True},
                {"action": "save", "speakers": ["media_player.living_room"], "volume": 105},
            ):
                self.assertEqual(self.request(port, "POST", "/api/audio", headers, json.dumps(bad))[0], 400)

            # Save valid settings and verify persistence
            status, body, _ = self.request(port, "POST", "/api/audio", headers, json.dumps({"action": "save", "speakers": ["media_player.living_room"], "volume": 65}))
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), {"ok": True, "speakers": ["media_player.living_room"], "volume": 65})
            status, body, _ = self.request(port, "GET", "/api/audio")
            self.assertEqual(json.loads(body)["speakers"], ["media_player.living_room"])
            self.assertEqual(json.loads(body)["volume"], 65)

            # Preview start & stop
            status, body, _ = self.request(port, "POST", "/api/audio", headers, json.dumps({"action": "test", "speakers": ["media_player.living_room"], "volume": 50}))
            self.assertEqual(status, 200)
            self.assertTrue(json.loads(body)["ok"])
            status, body, _ = self.request(port, "POST", "/api/audio", headers, json.dumps({"action": "stop_test"}))
            self.assertEqual(status, 200)
            self.assertTrue(json.loads(body)["ok"])

