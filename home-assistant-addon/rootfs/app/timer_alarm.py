"""Dynamic HA media_player alarm transport and verified installation of the local sound asset."""
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import tempfile
import threading
import time
import uuid
from pathlib import Path

ENTITY_ID = re.compile(r"^media_player\.[a-z0-9_]{1,120}$")
MEDIA_CONTENT_ID = "media-source://media_source/local/le-carnet/timer-alarm-v1.mp3"
MEDIA_CONTENT_TYPE = "audio/mpeg"
MEDIA_TITLE = "Le Carnet timerlarm"


def is_selectable_speaker(entity_id, excluded=()):
    return (
        isinstance(entity_id, str)
        and bool(ENTITY_ID.fullmatch(entity_id))
        and not entity_id.startswith("media_player.spotify")
        and entity_id not in excluded
    )


def is_own_media(player):
    if not isinstance(player, dict):
        return False
    attrs = player.get("attributes")
    if not isinstance(attrs, dict):
        return False
    return (
        "timer-alarm-v1.mp3" in str(attrs.get("media_content_id", ""))
        or attrs.get("media_title") == MEDIA_TITLE
    )


def install_sound(source=None, destination=None):
    source = Path(source or Path(__file__).parent / 'media')
    destination = Path(destination or os.environ.get('CARNET_MEDIA_DIR', '/media/le-carnet'))
    manifest = json.loads((source / 'timer-alarm-v1.json').read_text(encoding='utf-8'))
    data = (source / 'timer-alarm-v1.mp3').read_bytes()
    if hashlib.sha256(data).hexdigest() != manifest['sha256']:
        raise ValueError('Larmfilens kontrollsumma stämmer inte')
    destination.mkdir(parents=True, exist_ok=True)
    target = destination / 'timer-alarm-v1.mp3'
    if target.exists():
        previous = hashlib.sha256(target.read_bytes()).hexdigest()
        if previous == manifest['sha256']:
            return
        shutil.copy2(target, destination / f'timer-alarm-v1.before-{previous[:12]}.mp3')
    handle, name = tempfile.mkstemp(prefix='alarm-', suffix='.tmp', dir=destination)
    try:
        with os.fdopen(handle, 'wb') as file:
            file.write(data)
            file.flush()
            os.fsync(file.fileno())
        os.replace(name, target)
    finally:
        if os.path.exists(name):
            os.unlink(name)


class AlarmBridge:
    def __init__(self, request, get_settings=None, poll_timeout=2.5, poll_interval=0.2, stop_retries=3, stop_delay=0.35):
        self.request = request
        self.get_settings = get_settings or (lambda: {"speakers": [], "volume": 45})
        self.poll_timeout = poll_timeout
        self.poll_interval = poll_interval
        self.stop_retries = stop_retries
        self.stop_delay = stop_delay
        self._lock = threading.Lock()
        self._active_alarm_id = None
        self._active_until = 0.0
        self._active_speakers = ()
        self._dispatched_speakers = frozenset()
        self._confirmed_speakers = frozenset()
        self._preview_timer = None

    def _cancel_preview_timer(self):
        with self._lock:
            timer = self._preview_timer
            self._preview_timer = None
        if timer is not None:
            timer.cancel()

    def _clean_speakers(self, speakers):
        seen = []
        for entity in speakers or ():
            if isinstance(entity, str) and ENTITY_ID.fullmatch(entity) and entity not in seen:
                seen.append(entity)
        return tuple(seen)

    def state(self, entity):
        return self.request("states/" + entity, timeout=2)

    def ready(self):
        settings = self.get_settings() or {}
        speakers = self._clean_speakers(settings.get("speakers"))
        if not speakers:
            return True
        for entity in speakers:
            try:
                if isinstance(self.state(entity), dict):
                    return True
            except (OSError, ValueError, RuntimeError):
                continue
        return False

    def _play_on_speakers(self, alarm_id, until_at, speakers, volume):
        clean = self._clean_speakers(speakers)
        vol = max(5, min(100, int(volume))) if isinstance(volume, int) and not isinstance(volume, bool) else 45
        volume_level = round(vol / 100.0, 2)
        if not clean:
            with self._lock:
                self._active_alarm_id = alarm_id
                self._active_until = float(until_at)
                self._active_speakers = ()
                self._dispatched_speakers = frozenset()
                self._confirmed_speakers = frozenset()
            return {"mode": "visual", "speakers": {}}

        with self._lock:
            self._active_alarm_id = alarm_id
            self._active_until = float(until_at)
            self._active_speakers = clean
            self._dispatched_speakers = frozenset()
            self._confirmed_speakers = frozenset()

        def start_one(entity):
            try:
                player = self.state(entity)
            except (OSError, ValueError, RuntimeError):
                return entity, "status_unavailable", False
            if not isinstance(player, dict) or player.get("state") in (None, "unavailable", "unknown"):
                return entity, "unavailable", False
            with self._lock:
                if self._active_alarm_id != alarm_id or time.time() >= until_at:
                    return entity, "aborted", False
            try:
                self.request("services/media_player/volume_set", {"entity_id": entity, "volume_level": volume_level}, timeout=3)
            except (OSError, ValueError, RuntimeError):
                pass
            try:
                self.request("services/media_player/volume_mute", {"entity_id": entity, "is_volume_muted": False}, timeout=3)
            except (OSError, ValueError, RuntimeError):
                pass
            with self._lock:
                if self._active_alarm_id != alarm_id or time.time() >= until_at:
                    return entity, "aborted", False
            try:
                self.request(
                    "services/media_player/play_media",
                    {
                        "entity_id": entity,
                        "media_content_id": MEDIA_CONTENT_ID,
                        "media_content_type": MEDIA_CONTENT_TYPE,
                        "extra": {"title": MEDIA_TITLE},
                    },
                    timeout=5,
                )
                return entity, "dispatched", True
            except (OSError, ValueError, RuntimeError):
                return entity, "play_failed", False

        if len(clean) == 1:
            outcomes = [start_one(clean[0])]
        else:
            with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, len(clean))) as pool:
                outcomes = list(pool.map(start_one, clean))

        observed = {}
        dispatched = []
        for entity, status_str, was_dispatched in outcomes:
            observed[entity] = status_str
            if was_dispatched:
                dispatched.append(entity)

        if not dispatched:
            with self._lock:
                if self._active_alarm_id == alarm_id:
                    self._active_alarm_id = None
                    self._active_until = 0.0
                    self._active_speakers = ()
                    self._dispatched_speakers = frozenset()
                    self._confirmed_speakers = frozenset()
            raise RuntimeError("Ingen vald högtalare kunde spela upp larmet")

        with self._lock:
            if self._active_alarm_id == alarm_id:
                self._dispatched_speakers = frozenset(dispatched)

        confirmed = set()
        deadline = time.monotonic() + max(0.0, float(self.poll_timeout))
        while True:
            with self._lock:
                if self._active_alarm_id != alarm_id or time.time() >= until_at:
                    break
            for entity in dispatched:
                if entity in confirmed:
                    continue
                try:
                    player = self.state(entity)
                except (OSError, ValueError, RuntimeError):
                    continue
                if is_own_media(player) and player.get("state") in ("playing", "buffering"):
                    observed[entity] = "start_observed"
                    confirmed.add(entity)
            if len(confirmed) == len(dispatched) or time.monotonic() >= deadline:
                break
            time.sleep(max(0.01, float(self.poll_interval)))

        with self._lock:
            if self._active_alarm_id == alarm_id:
                self._confirmed_speakers = frozenset(confirmed)

        return {"mode": "audio", "speakers": observed}

    def start(self, alarm_id, until_at):
        self._cancel_preview_timer()
        settings = self.get_settings() or {}
        result = self._play_on_speakers(alarm_id, until_at, settings.get("speakers") or [], settings.get("volume", 45))
        if result["mode"] == "audio" and any(
            value in ("unavailable", "status_unavailable", "play_failed")
            for value in result["speakers"].values()
        ):
            try:
                self.notify(alarm_id, "En eller flera valda högtalare kunde inte nås")
            except (OSError, ValueError, RuntimeError):
                pass
        return result

    def stop(self, alarm_id=None):
        with self._lock:
            if alarm_id is not None and self._active_alarm_id not in (None, alarm_id):
                return {"stop_sent": False, "reason": "superseded"}
            active_speakers = list(self._active_speakers)
            dispatched = set(self._dispatched_speakers)
            self._active_alarm_id = None
            self._active_until = 0.0
            self._active_speakers = ()
            self._dispatched_speakers = frozenset()
            self._confirmed_speakers = frozenset()
            timer = self._preview_timer
            self._preview_timer = None
        if timer is not None:
            timer.cancel()

        configured = self._clean_speakers((self.get_settings() or {}).get("speakers"))
        targets = []
        for entity in active_speakers + list(configured):
            if entity not in targets:
                targets.append(entity)
        if not targets:
            return {"stop_sent": True, "stopped": []}

        def stop_one(entity):
            try:
                player = self.state(entity)
            except (OSError, ValueError, RuntimeError):
                return entity, False, False
            if not isinstance(player, dict):
                return entity, False, False
            attrs = player.get("attributes") if isinstance(player.get("attributes"), dict) else {}
            playing_state = player.get("state") in ("playing", "buffering")
            own = is_own_media(player)
            fallback_own = (
                entity in dispatched
                and not attrs.get("media_content_id")
                and not attrs.get("media_title")
                and playing_state
            )
            if own or fallback_own:
                try:
                    self.request("services/media_player/media_stop", {"entity_id": entity}, timeout=4)
                    return entity, True, True
                except (OSError, ValueError, RuntimeError):
                    return entity, True, False
            return entity, False, False

        stopped = []
        retries = max(1, int(self.stop_retries))
        for attempt in range(retries):
            if len(targets) == 1:
                results = [stop_one(targets[0])]
            else:
                with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, len(targets))) as pool:
                    results = list(pool.map(stop_one, targets))
            still_playing = False
            for entity, playing, was_stopped in results:
                if playing:
                    still_playing = True
                if was_stopped:
                    stopped.append(entity)
            if not still_playing or attempt + 1 >= retries:
                break
            time.sleep(max(0.0, float(self.stop_delay)))

        return {"stop_sent": True, "stopped": sorted(set(stopped))}

    def active(self, alarm_id):
        with self._lock:
            if self._active_alarm_id != alarm_id or time.time() >= self._active_until:
                return False
            confirmed = tuple(self._confirmed_speakers)
        if not confirmed:
            return True
        for entity in confirmed:
            try:
                player = self.state(entity)
            except (OSError, ValueError, RuntimeError):
                return True
            if is_own_media(player) and player.get("state") in ("playing", "buffering"):
                return True
        return False

    def preview_start(self, speakers, volume, duration=10):
        with self._lock:
            if (
                self._active_alarm_id is not None
                and not self._active_alarm_id.startswith("preview-")
                and time.time() < self._active_until
            ):
                raise RuntimeError("Ett timerlarm pågår redan")
            existing_preview = self._active_alarm_id if (self._active_alarm_id or "").startswith("preview-") else None
        if existing_preview:
            self.stop(existing_preview)
        clean = self._clean_speakers(speakers)
        if not clean:
            raise ValueError("Välj minst en högtalare för att provspela")
        preview_id = f"preview-{uuid.uuid4().hex[:12]}"
        until_at = time.time() + max(1, float(duration))
        result = self._play_on_speakers(preview_id, until_at, clean, volume)
        timer = threading.Timer(max(1, float(duration)), lambda: self.stop(preview_id))
        timer.daemon = True
        with self._lock:
            if self._active_alarm_id == preview_id:
                self._preview_timer = timer
                timer.start()
        return result

    def preview_stop(self):
        with self._lock:
            preview_id = self._active_alarm_id if (self._active_alarm_id or "").startswith("preview-") else None
        if preview_id is None:
            self._cancel_preview_timer()
            return {"stop_sent": True, "stopped": []}
        return self.stop(preview_id)

    def notify(self, alarm_id, reason):
        try:
            self.request(
                "services/persistent_notification/create",
                {
                    "notification_id": "le_carnet_timer_delivery",
                    "title": "Le Carnet: timerlarm behöver kontrolleras",
                    "message": f"Timern är klar. Larm {alarm_id[:8]}: {reason}. Gamla eller osäkert levererade larm spelas inte om.",
                },
                timeout=3,
            )
        except (OSError, ValueError, RuntimeError):
            pass
