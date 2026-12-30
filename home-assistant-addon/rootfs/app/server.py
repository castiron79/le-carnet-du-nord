import json
import mimetypes
import math
import os
import re
import sqlite3
import stat
import shutil
import tempfile
import threading
import time
import urllib.error
import urllib.request
import zipfile
import sys
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from timer_engine import TimerEngine, TimerError
from timer_alarm import AlarmBridge, ENTITY_ID, install_sound, is_selectable_speaker

TIMER_ENGINE = None

ROOT = Path(os.environ.get("CARNET_WEB_DIR", "/app/www"))
DATA = Path(os.environ.get("CARNET_DATA_DIR", "/data"))
DATA.mkdir(parents=True, exist_ok=True)
DB = DATA / "le-carnet.db"
RECIPE_ID = re.compile(r"[a-z0-9][a-z0-9-]{0,119}")
RECIPES = Path(os.environ.get("CARNET_RECIPES_DIR", str(DATA / "recipes")))
RECIPES.mkdir(parents=True, exist_ok=True)
OPTIONS = DATA / "options.json"
SYNC_STATE = DATA / "github-sync.json"
SYNC_LOCK = threading.Lock()
sync_status = {"state": "idle", "message": "Inte synkroniserad ännu", "last_sync": None, "revision": None}
LOCK = threading.Lock()


def read_options():
    try:
        data = json.loads(OPTIONS.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError, json.JSONDecodeError):
        return {}


def is_editor_mode():
    return read_options().get("editor_mode") is True


def default_servings():
    raw = read_options().get("default_servings")
    return 4 if str(raw).strip() == "4" else 2


def spotify_settings():
    opts = read_options()
    entity = str(opts.get("spotify_entity") or "").strip()
    target = str(opts.get("spotify_target_entity") or "").strip()
    device = str(opts.get("spotify_device_name") or "").strip()
    if (
        not entity
        or not target
        or not device
        or not ENTITY_ID.fullmatch(entity)
        or not ENTITY_ID.fullmatch(target)
        or not (1 <= len(device) <= 120)
    ):
        return None
    return {"entity": entity, "target": target, "device": device}


def excluded_audio_entities():
    cfg = spotify_settings()
    return {cfg["entity"]} if cfg else set()


def load_audio_settings():
    excluded = excluded_audio_entities()
    try:
        with connect() as db:
            row = db.execute("SELECT speakers, volume FROM audio_settings WHERE id=1").fetchone()
    except sqlite3.Error:
        return {"speakers": [], "volume": 45}
    if not row:
        return {"speakers": [], "volume": 45}
    try:
        raw_speakers = json.loads(row["speakers"])
    except (TypeError, ValueError, json.JSONDecodeError):
        raw_speakers = []
    speakers = []
    if isinstance(raw_speakers, list):
        for item in raw_speakers:
            if is_selectable_speaker(item, excluded) and item not in speakers:
                speakers.append(item)
    volume = row["volume"] if type(row["volume"]) is int and 5 <= row["volume"] <= 100 else 45
    return {"speakers": speakers, "volume": volume}


def save_audio_settings(speakers, volume):
    if not isinstance(speakers, list) or len(speakers) > 16:
        raise ValueError("Ogiltig högtalarlista")
    excluded = excluded_audio_entities()
    clean = []
    for item in speakers:
        if not is_selectable_speaker(item, excluded):
            raise ValueError("Ogiltig högtalarentitet")
        if item not in clean:
            clean.append(item)
    if type(volume) is not int or not (5 <= volume <= 100):
        raise ValueError("Larmvolym måste vara mellan 5 och 100")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with connect() as db:
        db.execute(
            "INSERT INTO audio_settings(id, speakers, volume, updated_at) VALUES(1, ?, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET speakers=excluded.speakers, volume=excluded.volume, updated_at=excluded.updated_at",
            (json.dumps(clean, ensure_ascii=False), volume, now),
        )
        db.commit()
    return {"speakers": clean, "volume": volume}


def ha_request(path, data=None, timeout=15):
    token = os.environ.get("SUPERVISOR_TOKEN")
    if not token:
        raise RuntimeError("Home Assistant unavailable")
    request = urllib.request.Request(
        "http://supervisor/core/api/" + path,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


ALARM_BRIDGE = AlarmBridge(lambda *a, **kw: ha_request(*a, **kw), lambda: load_audio_settings())


def snapshot():
    cfg = spotify_settings()
    if cfg is None:
        return {"enabled": False, "state": "disabled"}
    player = ha_request("states/" + cfg["entity"])
    target = ha_request("states/" + cfg["target"])
    attrs = player.get("attributes", {})
    available = (
        player.get("state") not in (None, "unknown", "unavailable")
        and target.get("state") not in (None, "unknown", "unavailable")
    )
    on_target = attrs.get("source") == cfg["device"]
    return {
        "enabled": True,
        "state": ("playing" if on_target and player.get("state") == "playing" else "paused") if available else "unavailable",
    }


def status():
    if spotify_settings() is None:
        return {"enabled": False, "state": "disabled"}
    try:
        return snapshot()
    except (OSError, ValueError, RuntimeError):
        return {"enabled": True, "state": "unavailable"}


def command(action):
    # Explicit desired action avoids double toggles from stale pages or retries.
    if action not in ("play", "pause"):
        return {"error": "Ogiltig åtgärd"}, 400
    cfg = spotify_settings()
    if cfg is None:
        return {"enabled": False, "state": "disabled", "error": "Spotify är inte aktiverat"}, 404
    if not LOCK.acquire(blocking=False):
        return {"error": "Vänta tills föregående tryck är klart"}, 409
    try:
        if snapshot()["state"] == "unavailable":
            return {"enabled": True, "state": "unavailable", "error": "Starta Spotify manuellt och försök igen"}, 503
        player = ha_request("states/" + cfg["entity"])
        on_target = player.get("attributes", {}).get("source") == cfg["device"]
        data = {"entity_id": cfg["entity"], "device_id": cfg["device"]}
        if action == "pause":
            # Never pause playback in another room.
            if on_target and player.get("state") == "playing":
                ha_request("services/spotifyplus/player_media_pause", data)
        elif on_target and player.get("state") == "paused":
            ha_request("services/spotifyplus/player_media_resume", data)
        elif not (on_target and player.get("state") == "playing"):
            ha_request(
                "services/spotifyplus/player_transfer_playback",
                {**data, "play": True, "force_activate_device": True, "delay": 2},
                timeout=20,
            )
        return {"ok": True}, 200
    except (OSError, ValueError, RuntimeError):
        return {"enabled": True, "state": "unavailable", "error": "Kunde inte styra Spotify. Starta manuellt och försök igen"}, 502
    finally:
        LOCK.release()


def synced_revision():
    try:
        revision = str(json.loads(SYNC_STATE.read_text(encoding="utf-8")).get("revision", "")).lower()
    except (OSError, ValueError, json.JSONDecodeError):
        return None
    return revision[:12] if re.fullmatch(r"[0-9a-f]{40}", revision) else None


def github_request(url, token, accept="application/vnd.github+json"):
    headers = {"Accept": accept, "User-Agent": "le-carnet-du-nord/1.2", "X-GitHub-Api-Version": "2022-11-28"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return urllib.request.Request(url, headers=headers)


def scalar(value):
    value = value.strip()
    if value.startswith("[") and value.endswith("]"):
        items = [x.strip().strip("\"'") for x in value[1:-1].split(",")]
        return [item for item in items if item]
    if re.fullmatch(r"\d+(?:\.\d+)?", value):
        return float(value) if "." in value else int(value)
    return value.strip("\"'")


QUANTITY_REFERENCE = re.compile(r"\{\{q:([a-z][a-z0-9-]*)(?:\*([0-9]+(?:\.[0-9]+)?))?(?::(amount))?\}\}")


def load_quantities(folder, ingredient_text, step_text):
    path = folder / "quantities.json"
    combined = ingredient_text + "\n" + step_text
    if not path.is_file():
        if "{{q:" in combined:
            raise ValueError("Mängdreferens utan quantities.json")
        return None
    if path.stat().st_size > 100_000:
        raise ValueError("För stor quantities.json")
    manifest = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or type(manifest.get("version")) is not int or manifest["version"] != 1:
        raise ValueError("Ogiltig mängdversion")
    entries = manifest.get("quantities")
    if not isinstance(entries, list) or not entries:
        raise ValueError("quantities måste vara en icke-tom lista")

    def positive(value):
        return type(value) in (int, float) and math.isfinite(value) and value > 0

    def forms_valid(value):
        return (isinstance(value, str) and bool(value.strip())) or (isinstance(value, dict)
            and all(isinstance(value.get(key), str) and value[key].strip() for key in ("one", "other")))

    ids = set()
    for item in entries:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not re.fullmatch(r"[a-z][a-z0-9-]*", item["id"]):
            raise ValueError("Ogiltigt mängd-ID")
        if item["id"] in ids:
            raise ValueError("Duplicerat mängd-ID")
        ids.add(item["id"])
        amount = item.get("amount")
        if not (positive(amount) or (isinstance(amount, list) and len(amount) == 2
                and all(positive(n) for n in amount) and amount[0] <= amount[1])):
            raise ValueError("Ogiltig mängd")
        if not forms_valid(item.get("name")) or ("unit" in item and not forms_valid(item["unit"])):
            raise ValueError("Ogiltiga ordformer")
    ingredient_ids = set()
    for text, ingredients in ((ingredient_text, True), (step_text, False)):
        for match in QUANTITY_REFERENCE.finditer(text):
            if match[1] not in ids:
                raise ValueError("Okänt mängd-ID")
            if match[2] is not None and not 0 < float(match[2]) <= 1:
                raise ValueError("Ogiltig andel")
            if ingredients:
                ingredient_ids.add(match[1])
        if "{{q:" in QUANTITY_REFERENCE.sub("", text):
            raise ValueError("Felaktig mängdreferens")
    if ids - ingredient_ids:
        raise ValueError("Mängden saknas i ingredienslistan")
    if re.search(r"^-\s+[0-9¼½¾⅓⅔⅛⅜⅝⅞]", ingredient_text, re.M):
        raise ValueError("Kända ingrediensmängder måste använda mängdreferenser")
    if (any("{{q:" in line and not re.match(r"^-\s+", line) for line in ingredient_text.splitlines())
            or any("{{q:" in line and not re.match(r"^\d+\.\s+", line) for line in step_text.splitlines())):
        raise ValueError("Mängdreferenser tillåts bara i ingrediensrader och numrerade steg")
    return manifest


def parse_recipe(folder):
    source = (folder / "recipe.md").read_text(encoding="utf-8")
    parts = source.split("---", 2)
    if len(parts) < 3:
        return None
    meta, nested = {}, None
    for line in parts[1].splitlines():
        if not line.strip():
            continue
        if line.lstrip().startswith("- ") and nested:
            if not isinstance(meta.get(nested), list):
                meta[nested] = []
            meta[nested].append(scalar(line.lstrip()[2:]))
        elif line.startswith("  ") and nested and ":" in line:
            key, value = line.strip().split(":", 1)
            meta[nested][key] = scalar(value)
        elif ":" in line:
            key, value = line.split(":", 1)
            key = key.strip()
            if value.strip():
                meta[key], nested = scalar(value), None
            else:
                meta[key], nested = {}, key
    if meta.get("status") not in ("published", "review"):
        return None
    body = parts[2]
    def block(name, following=None):
        end = rf"(?=\n## {re.escape(following)}|\Z)" if following else r"(?=\n## |\Z)"
        match = re.search(rf"## {re.escape(name)}\s*(.*?){end}", body, re.S | re.I)
        return match.group(1).strip() if match else ""
    ingredient_text = block("Ingredienser", "Gör så här")
    step_text = block("Gör så här", "Serveringstips")
    quantities = load_quantities(folder, ingredient_text, step_text)
    outside = body.replace(ingredient_text, "").replace(step_text, "")
    if "{{q:" in outside or "{{q:" in parts[1]:
        raise ValueError("Mängdreferenser tillåts bara i ingrediensrader och steg")
    ingredients = []
    for heading, items in re.findall(r"###\s+([^\n]+)\n(.*?)(?=\n###|\Z)", ingredient_text, re.S):
        group_items = [x.strip() for x in re.findall(r"^-\s+(.+)$", items, re.M)]
        if group_items:
            ingredients.append({"heading": heading.strip(), "items": group_items})
    if not ingredients:
        flat_items = [x.strip() for x in re.findall(r"^-\s+(.+)$", ingredient_text, re.M)]
        if flat_items:
            ingredients.append({"heading": "Ingredienser", "items": flat_items})
    steps = []
    for line in block("Gör så här", "Serveringstips").splitlines():
        numbered = re.match(r"^\s*\d+\.\s+(.+?)\s*$", line)
        if not numbered:
            continue
        content = numbered.group(1)
        bold = re.match(r"^\*\*(.+?)\*\*\s*(.*)$", content)
        if bold:
            title, detail = bold.group(1).rstrip(". "), bold.group(2).strip()
        else:
            title, separator, detail = content.partition(". ")
            title, detail = title.rstrip(". "), detail.strip() if separator else ""
        detail = re.sub(r"^\d+\.\s+", "", detail)
        steps.append({"title": title, "items": [detail] if detail else []})

    load_step_timers(folder, steps)

    # Ett frivilligt, separat illustrationsmanifest ger 0..N bilder per steg.
    # Filsökvägar hålls strikt lokala och inga externa bild-URL:er godtas.
    manifest_path = folder / "illustrations.json"
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or type(manifest.get("version")) is not int or manifest["version"] != 1:
            raise ValueError("Ogiltig illustrationsversion")
        entries = manifest.get("illustrations")
        if not isinstance(entries, list):
            raise ValueError("illustrations måste vara en lista")
        used = set()
        for item in entries:
            if not isinstance(item, dict) or type(item.get("step")) is not int or not 1 <= item["step"] <= len(steps):
                raise ValueError("Illustration pekar på ett ogiltigt steg")
            kind, filename = item.get("kind"), item.get("file")
            if kind not in ("action", "result", "detail") or not isinstance(filename, str):
                raise ValueError("Ogiltig illustrationskategori eller fil")
            if not re.fullmatch(r"step-\d{2,}-" + kind + r"-\d{2,}\.(?:webp|avif)", filename):
                raise ValueError("Ogiltigt eller osäkert illustrationsfilnamn")
            if filename in used or not (folder / filename).is_file():
                raise ValueError("Duplicerad eller saknad illustrationsfil")
            used.add(filename)
            if (folder / filename).stat().st_size > 2_000_000:
                raise ValueError("För stor illustrationsfil")
            alt, caption = item.get("alt"), item.get("caption")
            if not isinstance(alt, str) or not alt.strip() or not isinstance(caption, str):
                raise ValueError("Alt-text och caption måste vara strängar")
            path = f"recipe-assets/{folder.name}/{filename}"
            version = synced_revision()
            if version:
                path += f"?v={version}"
            steps[item["step"] - 1].setdefault("illustrations", []).append(
                {"kind": kind, "file": path, "alt": alt.strip(), "caption": caption.strip()}
            )
    def list_or_paragraphs(value):
        items = [x.strip() for x in re.findall(r"^-\s+(.+)$", value, re.M)]
        return items or [x.strip() for x in re.split(r"\n\s*\n", value) if x.strip()]
    def string_list(raw):
        if isinstance(raw, list):
            return [str(x).strip().strip("\"'") for x in raw if str(x).strip().strip("\"'")]
        if isinstance(raw, str):
            cleaned = raw.strip().strip("[]")
            return [x.strip().strip("\"'") for x in cleaned.split(",") if x.strip().strip("\"'")]
        return []
    def format_minutes(minutes):
        try:
            total_min = int(round(float(minutes)))
        except (TypeError, ValueError):
            return "0 min"
        if total_min >= 60:
            hours, mins = divmod(total_min, 60)
            return f"{hours} tim {mins} min" if mins else f"{hours} tim"
        return f"{total_min} min"
    def sentence_case(value):
        text = str(value or "").strip()
        return text[0].upper() + text[1:] if text else ""
    tips = list_or_paragraphs(block("Serveringstips", "Varför det blir så gott"))
    why = list_or_paragraphs(block("Varför det blir så gott", "Förvaring"))
    storage = block("Förvaring")
    nutrition = meta.get("nutrition", {})
    nutrition_method = str(nutrition.get("method", "")).strip()
    carb_group = str(meta.get("carb_group", "Övrigt"))
    if carb_group.lower() == "vetemjöl":
        carb_group = "bröd"
    image = f"recipe-assets/{folder.name}/{meta.get('hero_image', 'hero.webp')}"
    revision = synced_revision()
    if revision:
        image = f"{image}?v={revision}"
    tags = [sentence_case(t) for t in string_list(meta.get("tags", [])) if sentence_case(t)]
    allergens = string_list(meta.get("allergens", [])) if "allergens" in meta else None
    sommelier = str(meta.get("sommelier", "")).strip()
    total_minutes = meta.get("total_minutes", 0)
    active_minutes = meta.get("active_minutes", meta.get("cook_minutes", 0))
    meal_type = sentence_case(meta.get("meal_type", "Middag"))
    return {"id": meta.get("id", folder.name), "title": str(meta.get("restaurant_title", meta.get("title", folder.name))).upper(), "subtitle": str(meta.get("subtitle", "RECETTE DE LA MAISON")).upper(), "swedishTitle": meta.get("title", folder.name), "description": meta.get("summary", ""), "publishedAt": str(meta.get("published_at", "")), "updatedAt": str(meta.get("updated_at", "")), "protein": sentence_case(meta.get("protein_group", "Övrigt")), "carb": sentence_case(carb_group), "category": meal_type, "tags": tags, **({"allergens": allergens} if allergens is not None else {}), **({"storage": storage} if storage else {}), **({"sommelier": sommelier} if sommelier else {}), **({"nutritionMethod": nutrition_method} if nutrition_method else {}), "image": image, "prep": meta.get("prep_minutes", 0), "active": active_minutes, "totalMinutes": total_minutes, "total": format_minutes(total_minutes), "servings": meta.get("servings", 1), "occasion": meal_type, "macros": {"kcal": nutrition.get("kcal", 0), "protein": nutrition.get("protein_g", 0), "carbs": nutrition.get("carbs_g", 0), "fat": nutrition.get("fat_g", 0), "fiber": nutrition.get("fiber_g", 0)}, "ingredients": ingredients, **({"quantities": quantities} if quantities is not None else {}), "steps": steps, "tips": tips, "why": why}


def load_step_timers(folder, steps):
    file = folder / 'timers.json'
    if not file.is_file():
        return
    if file.stat().st_size > 100_000:
        raise ValueError('För stor timers.json')
    manifest = json.loads(file.read_text(encoding='utf-8'))
    if not isinstance(manifest, dict) or type(manifest.get('version')) is not int or manifest['version'] != 1 or not isinstance(manifest.get('timers'), list):
        raise ValueError('Ogiltig timers.json')
    used = set()
    for timer in manifest['timers']:
        if not isinstance(timer, dict):
            raise ValueError('Ogiltig steg-timer')
        timer_id, step, seconds = timer.get('id'), timer.get('step'), timer.get('seconds')
        label, note = timer.get('label'), timer.get('note')
        if not isinstance(timer_id, str) or not re.fullmatch(r'[a-z][a-z0-9-]{0,63}', timer_id) or timer_id in used:
            raise ValueError('Ogiltigt eller duplicerat timer-id')
        if type(step) is not int or not 1 <= step <= len(steps) or type(seconds) is not int or not 10 <= seconds <= 86400:
            raise ValueError('Ogiltigt timersteg eller tidsvärde')
        if not isinstance(label, str) or not label.strip() or len(label) > 100 or ('note' in timer and (not isinstance(note, str) or len(note) > 200)):
            raise ValueError('Ogiltig timertext')
        used.add(timer_id)
        clean = {key: timer[key] for key in ('id', 'step', 'seconds', 'label')}
        if note is not None:
            clean['note'] = note
        steps[step - 1].setdefault('timers', []).append(clean)


def load_recipes():
    result = []
    for folder in sorted((x for x in RECIPES.iterdir() if x.is_dir()), key=lambda x: x.name):
        try:
            parsed = parse_recipe(folder)
            if parsed:
                result.append(parsed)
        except (OSError, UnicodeError, ValueError):
            continue
    return sorted(result, key=lambda recipe: (recipe.get("publishedAt") or recipe.get("updatedAt") or "", recipe.get("swedishTitle", "")), reverse=True)


def recipe_folders(root):
    return sorted({p.parent for p in root.rglob("recipe.md") if ".git" not in p.parts}, key=lambda p: p.name)


QUICK_TIMER = re.compile(r"^quick:([a-z0-9åäöé][a-z0-9åäöé-]{0,60}):([0-9]{2,5})$")


def iter_static_timers(key_prefix):
    if key_prefix == "soup-":
        sources = ((ROOT / "soups-data.json", ("soups",), "soup-"),)
    elif key_prefix == "sauce-":
        sources = ((ROOT / "handbook-data.json", ("sauces", "savoir"), "sauce-"),)
    else:
        return
    for path, sections, prefix in sources:
        if not path.is_file():
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, UnicodeError, ValueError, json.JSONDecodeError):
            continue
        if not isinstance(data, dict):
            continue
        for section in sections:
            entries = data.get(section)
            if not isinstance(entries, list):
                continue
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                entry_id, title, recipe = entry.get("id"), entry.get("title"), entry.get("recipe")
                if not isinstance(entry_id, str) or not isinstance(title, str) or not isinstance(recipe, dict):
                    continue
                steps, timers = recipe.get("steps"), recipe.get("timers")
                if not isinstance(steps, list) or not isinstance(timers, list):
                    continue
                recipe_id = f"{prefix}{entry_id}"
                for timer in timers:
                    if not isinstance(timer, dict):
                        continue
                    timer_id, step, seconds, label = timer.get("id"), timer.get("step"), timer.get("seconds"), timer.get("label")
                    if (
                        isinstance(timer_id, str)
                        and re.fullmatch(r"[a-z][a-z0-9-]{0,63}", timer_id)
                        and type(step) is int
                        and 1 <= step <= len(steps)
                        and type(seconds) is int
                        and 10 <= seconds <= 86400
                        and isinstance(label, str)
                        and label.strip()
                        and len(label) <= 100
                    ):
                        yield {
                            "recipe_id": recipe_id,
                            "timer_id": timer_id,
                            "initial": seconds,
                            "title": title,
                            "label": label,
                            "step": step,
                        }


def timer_definition(key):
    quick = QUICK_TIMER.fullmatch(key) if isinstance(key, str) else None
    if quick:
        seconds = int(quick[2])
        if 10 <= seconds <= 43200:
            slug = quick[1]
            label = slug.replace("-", " ").capitalize()
            return {"recipe_id": "quick", "timer_id": slug, "initial": seconds,
                    "title": "Snabbtimer", "label": label, "step": 0}
        return None
    if isinstance(key, str):
        for prefix in ("soup-", "sauce-"):
            if key.startswith(prefix):
                for definition in iter_static_timers(prefix):
                    if TimerEngine.key(definition["recipe_id"], definition["timer_id"], definition["initial"]) == key:
                        return definition
    for recipe in load_recipes():
        for step in recipe['steps']:
            for timer in step.get('timers', []):
                if TimerEngine.key(recipe['id'], timer['id'], timer['seconds']) == key:
                    return {'recipe_id': recipe['id'], 'timer_id': timer['id'], 'initial': timer['seconds'],
                            'title': recipe['swedishTitle'], 'label': timer['label'], 'step': timer['step']}
    return None


def validate_recipe_files(folder):
    """Flat package boundary; return only the declared image filenames."""
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError("Receptmappen måste vara en vanlig katalog")
    files = {entry.name: entry for entry in folder.iterdir()}
    for name, entry in files.items():
        if not stat.S_ISREG(entry.lstat().st_mode):
            raise ValueError(f"Endast vanliga filer direkt i receptmappen tillåts: {name}")
    if "recipe.md" not in files:
        raise ValueError("recipe.md saknas")
    source = files["recipe.md"].read_text(encoding="utf-8")
    frontmatter = re.match(r"^---\r?\n(.*?)\r?\n---(?:\r?\n|$)", source, re.S)
    match = re.search(r"^hero_image:\s*(.+?)\s*$", frontmatter[1] if frontmatter else "", re.M)
    hero = match[1].strip("\"'") if match else ""
    if hero not in ("hero.webp", "hero.avif"):
        raise ValueError("hero_image måste vara exakt hero.webp eller hero.avif")
    allowed = {"recipe.md", "quantities.json", "timers.json", "illustrations.json", hero}
    images = {hero}
    manifests = {}
    for name in ("quantities.json", "timers.json", "illustrations.json"):
        if name not in files:
            continue
        if name != "illustrations.json" and files[name].stat().st_size > 100_000:
            raise ValueError(f"För stor {name}")
        manifests[name] = json.loads(files[name].read_text(encoding="utf-8"))
    if "illustrations.json" in manifests:
        manifest = manifests["illustrations.json"]
        if not isinstance(manifest, dict) or type(manifest.get("version")) is not int or manifest["version"] != 1 or not isinstance(manifest.get("illustrations"), list):
            raise ValueError("Ogiltigt illustrationsmanifest")
        for item in manifest["illustrations"]:
            name = item.get("file") if isinstance(item, dict) else None
            match = re.fullmatch(r"step-([0-9]{2,})-(action|result|detail)-[0-9]{2,}\.(webp|avif)", name) if isinstance(name, str) else None
            if not match or type(item.get("step")) is not int or int(match[1]) != item["step"] or match[2] != item.get("kind"):
                raise ValueError("Ogiltigt illustrationsfilnamn")
            allowed.add(name)
            images.add(name)
    extra = files.keys() - allowed
    if extra:
        raise ValueError(f"Otillåten eller orefererad fil: {sorted(extra)[0]}")
    for name in images:
        if name not in files:
            raise ValueError(f"Refererad bild saknas: {name}")
        image = files[name]
        size = image.stat().st_size
        if size > (12_000_000 if name == hero else 2_000_000):
            raise ValueError(f"För stor bild: {name}")
        with image.open("rb") as stream:
            head = stream.read(16)
            if name.endswith(".webp"):
                valid = (size >= 20 and len(head) == 16 and head[:4] == b"RIFF" and head[8:12] == b"WEBP"
                         and int.from_bytes(head[4:8], "little") + 8 == size
                         and head[12:16] in (b"VP8 ", b"VP8L", b"VP8X"))
            else:
                end = int.from_bytes(head[:4], "big")
                valid = len(head) == 16 and head[4:8] == b"ftyp" and 16 <= end <= size and end % 4 == 0
                if valid:
                    valid = head[8:12] == b"avif"
                    for offset in range(16, end, 4):
                        if stream.read(4) == b"avif":
                            valid = True
                            break
            if not valid:
                raise ValueError(f"Bildformatet stämmer inte med filnamnet: {name}")
    return images


def migrate_legacy_recipes(legacy=Path("/config/recipes")):
    try:
        if any(RECIPES.iterdir()):
            return 0
        if not legacy.is_dir() or legacy.resolve() == RECIPES.resolve():
            return 0
    except OSError:
        return 0
    copied = 0
    for folder in sorted((x for x in legacy.iterdir() if x.is_dir()), key=lambda x: x.name):
        if not RECIPE_ID.fullmatch(folder.name):
            continue
        try:
            validate_recipe_files(folder)
            if parse_recipe(folder) is None:
                continue
            target = RECIPES / folder.name
            if not target.exists():
                shutil.copytree(folder, target)
                copied += 1
        except (OSError, UnicodeError, ValueError):
            continue
    return copied


def install_synced_recipes(source_root, revision):
    incoming = recipe_folders(source_root)
    if not incoming:
        raise ValueError("GitHub-arkivet innehåller inga recept")
    names = []
    for folder in incoming:
        validate_recipe_files(folder)
        if not RECIPE_ID.fullmatch(folder.name) or parse_recipe(folder) is None:
            raise ValueError(f"Ogiltigt receptpaket: {folder.name}")
        names.append(folder.name)
    with tempfile.TemporaryDirectory(dir=RECIPES, prefix=".sync-") as stage_name:
        stage = Path(stage_name)
        for folder in incoming:
            shutil.copytree(folder, stage / folder.name)
        for name in names:
            target, backup = RECIPES / name, RECIPES / f".{name}.previous"
            if backup.exists():
                shutil.rmtree(backup)
            if target.exists():
                target.rename(backup)
            try:
                (stage / name).rename(target)
                if backup.exists():
                    shutil.rmtree(backup)
            except Exception:
                if target.exists():
                    shutil.rmtree(target)
                if backup.exists():
                    backup.rename(target)
                raise
    allowed = set(names)
    for entry in list(RECIPES.iterdir()):
        if entry.name not in allowed:
            if entry.is_symlink() or entry.is_file():
                entry.unlink()
            elif entry.is_dir():
                shutil.rmtree(entry)
    SYNC_STATE.write_text(json.dumps({"revision": revision, "managed": names}, ensure_ascii=False), encoding="utf-8")
    return len(names)


def sync_from_github(force=False):
    global sync_status
    if not SYNC_LOCK.acquire(blocking=False):
        return sync_status
    try:
        opts = read_options()
        owner = str(opts.get("github_owner", "")).strip()
        repo = str(opts.get("github_repository", "")).strip()
        branch = str(opts.get("github_branch", "main")).strip() or "main"
        token = str(opts.get("github_token", "")).strip()
        if not owner or not repo or not token:
            sync_status = {**sync_status, "state": "unconfigured", "message": "GitHub-anslutningen är inte färdigkonfigurerad"}
            return sync_status
        commit_url = f"https://api.github.com/repos/{owner}/{repo}/commits/{branch}"
        with urllib.request.urlopen(github_request(commit_url, token), timeout=20) as response:
            revision = json.loads(response.read(2_000_000))["sha"]
        previous = None
        managed = []
        try:
            state_doc = json.loads(SYNC_STATE.read_text(encoding="utf-8"))
            if isinstance(state_doc, dict):
                previous = state_doc.get("revision")
                if isinstance(state_doc.get("managed"), list):
                    managed = state_doc["managed"]
        except (OSError, ValueError, json.JSONDecodeError):
            pass
        files_intact = bool(managed) and all(
            isinstance(name, str) and (RECIPES / name / "recipe.md").is_file() for name in managed
        )
        if previous == revision and files_intact and not force:
            sync_status = {"state": "current", "message": "Alla recept är aktuella", "last_sync": datetime.now(timezone.utc).isoformat(timespec="seconds"), "revision": revision[:7]}
            return sync_status
        archive_url = f"https://api.github.com/repos/{owner}/{repo}/zipball/{revision}"
        with urllib.request.urlopen(github_request(archive_url, token), timeout=60) as response:
            payload = response.read(100_000_001)
        if len(payload) > 100_000_000:
            raise ValueError("Receptarkivet är större än 100 MB")
        with tempfile.TemporaryDirectory(dir=DATA, prefix="github-") as temp_name:
            temp = Path(temp_name)
            archive = temp / "recipes.zip"
            archive.write_bytes(payload)
            extract = temp / "extract"
            extract.mkdir()
            with zipfile.ZipFile(archive) as bundle:
                total = 0
                for member in bundle.infolist():
                    relative = Path(member.filename)
                    if relative.is_absolute() or ".." in relative.parts:
                        raise ValueError("GitHub-arkivet innehåller en osäker sökväg")
                    total += member.file_size
                    if total > 200_000_000:
                        raise ValueError("Uppackat receptarkiv är för stort")
                    bundle.extract(member, extract)
            count = install_synced_recipes(extract, revision)
        sync_status = {"state": "current", "message": f"{count} recept synkroniserade", "last_sync": datetime.now(timezone.utc).isoformat(timespec="seconds"), "revision": revision[:7]}
    except (OSError, ValueError, KeyError, urllib.error.URLError, zipfile.BadZipFile) as exc:
        sync_status = {**sync_status, "state": "error", "message": f"Synkronisering misslyckades: {exc}"}
    finally:
        SYNC_LOCK.release()
    return sync_status


def sync_loop():
    time.sleep(2 if not any(RECIPES.iterdir()) else 8)
    while True:
        sync_from_github()
        minutes = max(5, min(1440, int(read_options().get("sync_minutes", 15))))
        time.sleep(minutes * 60)


def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("PRAGMA synchronous=NORMAL")
    db.execute("CREATE TABLE IF NOT EXISTS ratings (recipe_id TEXT PRIMARY KEY, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), updated_at TEXT NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS favorites (recipe_id TEXT PRIMARY KEY, updated_at TEXT NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS cooked (recipe_id TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, last_cooked_at TEXT NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, recipe_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('comment','change')), text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)")
    db.execute("CREATE INDEX IF NOT EXISTS idx_notes_recipe_id ON notes(recipe_id, created_at)")
    db.execute("CREATE TABLE IF NOT EXISTS handbook_pins (entry_id TEXT PRIMARY KEY, updated_at TEXT NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS audio_settings (id INTEGER PRIMARY KEY CHECK (id = 1), speakers TEXT NOT NULL DEFAULT '[]', volume INTEGER NOT NULL DEFAULT 45 CHECK (volume BETWEEN 5 AND 100), updated_at TEXT NOT NULL)")
    db.commit()
    return db


def is_supervisor_peer(address):
    # Supervisor Ingress and its watchdog use this documented internal address.
    # Never authorize forwarded headers or the app's own changing container IP.
    return address == "172.30.32.2"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        print("carnet peer=%s:" % self.client_address[0], fmt % args, flush=True)

    def parse_request(self):
        if not super().parse_request():
            return False
        # Apply before dispatch, including inherited HEAD and unsupported methods.
        if not is_supervisor_peer(self.client_address[0]):
            self.close_connection = True
            self.send_error(403, "Supervisor access required")
            return False
        return True

    def end_headers(self):
        path = urlparse(self.path).path
        if path in ("/", "/index.html") or path.endswith(".json"):
            self.send_header("Cache-Control", "no-store, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
        elif path.startswith("/handbook-illustrations/") or path.startswith("/soup-images/") or path.startswith("/sauce-images/"):
            self.send_header("Cache-Control", "no-cache")
        elif path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
        super().end_headers()

    def send_json(self, value, status=200):
        body = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path.startswith('/api/timer-requests/'):
            if TIMER_ENGINE is None:
                return self.send_json({'error': 'Timerdriften är inte startad'}, 503)
            try:
                return self.send_json(TIMER_ENGINE.request_result(path.removeprefix('/api/timer-requests/')))
            except TimerError as exc:
                return self.send_json({'error': str(exc)}, exc.status)
        if path == '/api/timers':
            if TIMER_ENGINE is None:
                return self.send_json({'error': 'Timerdriften är inte startad'}, 503)
            return self.send_json(TIMER_ENGINE.view())
        if path == "/api/config":
            return self.send_json({"editorMode": is_editor_mode(), "spotifyEnabled": spotify_settings() is not None, "defaultServings": default_servings()})
        if path == "/api/audio":
            saved = load_audio_settings()
            excluded = excluded_audio_entities()
            try:
                states = ha_request("states", timeout=8)
                if not isinstance(states, list):
                    raise ValueError("Ogiltigt HA-svar")
                devices = []
                seen = set()
                for entry in states:
                    if not isinstance(entry, dict):
                        continue
                    eid = entry.get("entity_id")
                    if not is_selectable_speaker(eid, excluded) or eid in seen:
                        continue
                    seen.add(eid)
                    attrs = entry.get("attributes") if isinstance(entry.get("attributes"), dict) else {}
                    name = str(attrs.get("friendly_name") or eid).strip() or eid
                    available = entry.get("state") not in (None, "unavailable", "unknown")
                    devices.append({"entity_id": eid, "name": name, "available": available})
                devices.sort(key=lambda item: item["name"].casefold())
                for eid in saved["speakers"]:
                    if eid not in seen:
                        devices.append({"entity_id": eid, "name": eid, "available": False})
                return self.send_json({"haAvailable": True, "devices": devices, "speakers": saved["speakers"], "volume": saved["volume"]})
            except (OSError, ValueError, RuntimeError):
                fallback = [{"entity_id": eid, "name": eid, "available": False} for eid in saved["speakers"]]
                return self.send_json({"haAvailable": False, "devices": fallback, "speakers": saved["speakers"], "volume": saved["volume"]})
        if path == "/api/spotify":
            return self.send_json(status())
        if path == "/api/recipes":
            return self.send_json(load_recipes())
        if path == "/api/sync":
            return self.send_json(sync_status)
        if path == "/api/states":
            with connect() as db:
                rating_rows = db.execute("SELECT recipe_id,rating FROM ratings").fetchall()
                favorite_rows = db.execute("SELECT recipe_id,updated_at FROM favorites").fetchall()
                cooked_rows = db.execute("SELECT recipe_id,count,last_cooked_at FROM cooked").fetchall()
            return self.send_json({
                "ratings": {row["recipe_id"]: row["rating"] for row in rating_rows},
                "favorites": {row["recipe_id"]: row["updated_at"] for row in favorite_rows},
                "cooked": {row["recipe_id"]: {"count": row["count"], "lastCookedAt": row["last_cooked_at"]} for row in cooked_rows},
            })
        if path == "/api/handbook-pins":
            with connect() as db:
                rows = db.execute("SELECT entry_id FROM handbook_pins").fetchall()
            return self.send_json({"pins": {row["entry_id"]: True for row in rows}})
        if path.startswith("/recipe-assets/"):
            parts = path.removeprefix("/recipe-assets/").split("/")
            if len(parts) != 2 or not RECIPE_ID.fullmatch(parts[0]):
                return self.send_error(404)
            folder, filename = RECIPES / parts[0], parts[1]
            try:
                if folder.resolve().parent != RECIPES.resolve() or filename not in validate_recipe_files(folder):
                    return self.send_error(404)
                target = folder / filename
                if target.resolve().parent != folder.resolve():
                    return self.send_error(404)
            except (OSError, ValueError, UnicodeError):
                return self.send_error(404)
            data = target.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "image/webp" if filename.endswith(".webp") else "image/avif")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            return self.wfile.write(data)
        if path.startswith("/api/state/"):
            recipe_id = path.removeprefix("/api/state/")
            if not RECIPE_ID.fullmatch(recipe_id):
                return self.send_json({"error": "Ogiltigt recept-id"}, 400)
            with connect() as db:
                row = db.execute("SELECT rating FROM ratings WHERE recipe_id=?", (recipe_id,)).fetchone()
                favorite = db.execute("SELECT updated_at FROM favorites WHERE recipe_id=?", (recipe_id,)).fetchone()
                cooked_row = db.execute("SELECT count,last_cooked_at FROM cooked WHERE recipe_id=?", (recipe_id,)).fetchone()
                rows = db.execute("SELECT id,kind,text,status,created_at FROM notes WHERE recipe_id=? AND status!='deleted' ORDER BY id", (recipe_id,)).fetchall()
            notes = [{"id": x["id"], "text": (("Ändringsförslag: " if x["kind"] == "change" else "") + x["text"]), "status": x["status"], "date": x["created_at"][:10]} for x in rows]
            return self.send_json({"rating": row["rating"] if row else 0, "favorite": bool(favorite), "favorite_updated_at": favorite["updated_at"] if favorite else None, "cooked": {"count": cooked_row["count"], "lastCookedAt": cooked_row["last_cooked_at"]} if cooked_row else {"count": 0, "lastCookedAt": None}, "notes": notes})
        if path == "/health":
            self.log_message("health ingress=%s", bool(self.headers.get("X-Ingress-Path")))
            if TIMER_ENGINE is not None:
                health = TIMER_ENGINE.health()
                return self.send_json({'status': 'ok' if health['ok'] else 'error', 'timers': health}, 200 if health['ok'] else 503)
            return self.send_json({"status": "ok"})
        if path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        if self.headers.get("X-Carnet-Request") != "1":
            return self.send_json({"error": "Ogiltig begäran"}, 403)
        try:
            if self.path == "/api/sync":
                result = sync_from_github(force=True)
                return self.send_json(result, 200 if result.get("state") != "error" else 502)
            if self.headers.get_content_type() != "application/json":
                return self.send_json({"error": "Endast JSON accepteras"}, 415)
            length = int(self.headers.get("Content-Length", "0"))
            if length < 2 or length > 20000:
                return self.send_json({"error": "Ogiltig storlek"}, 413)
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError("JSON-objekt krävs")
            if self.path == '/api/timers':
                if TIMER_ENGINE is None:
                    return self.send_json({'error': 'Timerdriften är inte startad'}, 503)
                try:
                    return self.send_json(TIMER_ENGINE.change(data))
                except TimerError as exc:
                    return self.send_json({'error': str(exc)}, exc.status)
            if self.path == "/api/audio":
                action = data.get("action", "save")
                if action == "save":
                    saved = save_audio_settings(data.get("speakers"), data.get("volume", 45))
                    return self.send_json({"ok": True, **saved}, 200)
                if action == "test":
                    raw_speakers = data.get("speakers")
                    volume = data.get("volume", 45)
                    if not isinstance(raw_speakers, list) or not (1 <= len(raw_speakers) <= 16):
                        raise ValueError("Välj minst en högtalare för att provspela")
                    excluded = excluded_audio_entities()
                    clean = []
                    for item in raw_speakers:
                        if not is_selectable_speaker(item, excluded):
                            raise ValueError("Ogiltig högtalarentitet")
                        if item not in clean:
                            clean.append(item)
                    if type(volume) is not int or not (5 <= volume <= 100):
                        raise ValueError("Larmvolym måste vara mellan 5 och 100")
                    try:
                        res = ALARM_BRIDGE.preview_start(clean, volume)
                        return self.send_json({"ok": True, "result": res}, 200)
                    except RuntimeError as exc:
                        code = 409 if "pågår redan" in str(exc) else 502
                        return self.send_json({"error": str(exc)}, code)
                    except OSError:
                        return self.send_json({"error": "Kunde inte nå Home Assistant"}, 502)
                if action == "stop_test":
                    return self.send_json({"ok": True, **ALARM_BRIDGE.preview_stop()}, 200)
                raise ValueError("Ogiltig ljudåtgärd")
            if self.path == "/api/spotify":
                result, code = command(data.get("action"))
                return self.send_json(result, code)
            if self.path == "/api/handbook-pins":
                entry_id = str(data.get("entry_id", ""))
                pinned = data.get("pinned")
                if not RECIPE_ID.fullmatch(entry_id) or not isinstance(pinned, bool):
                    raise ValueError("Ogiltig handboksmarkering")
                now = datetime.now(timezone.utc).isoformat(timespec="seconds")
                with connect() as db:
                    if pinned:
                        db.execute("INSERT INTO handbook_pins(entry_id,updated_at) VALUES(?,?) ON CONFLICT(entry_id) DO UPDATE SET updated_at=excluded.updated_at", (entry_id, now))
                    else:
                        db.execute("DELETE FROM handbook_pins WHERE entry_id=?", (entry_id,))
                    db.commit()
                return self.send_json({"ok": True}, 201)
            recipe_id = str(data.get("recipe_id", ""))
            if not RECIPE_ID.fullmatch(recipe_id):
                raise ValueError("Ogiltigt recept-id")
            now = datetime.now(timezone.utc).isoformat(timespec="seconds")
            with connect() as db:
                if self.path == "/api/ratings":
                    rating = int(data.get("rating", 0))
                    if rating not in range(1, 6):
                        raise ValueError("Betyg måste vara 1–5")
                    db.execute("INSERT INTO ratings(recipe_id,rating,updated_at) VALUES(?,?,?) ON CONFLICT(recipe_id) DO UPDATE SET rating=excluded.rating,updated_at=excluded.updated_at", (recipe_id, rating, now))
                elif self.path == "/api/favorites":
                    favorite = data.get("favorite")
                    if not isinstance(favorite, bool):
                        raise ValueError("Favorit måste vara true eller false")
                    if favorite:
                        db.execute("INSERT INTO favorites(recipe_id,updated_at) VALUES(?,?) ON CONFLICT(recipe_id) DO UPDATE SET updated_at=excluded.updated_at", (recipe_id, now))
                    else:
                        db.execute("DELETE FROM favorites WHERE recipe_id=?", (recipe_id,))
                elif self.path == "/api/cooked":
                    db.execute("INSERT INTO cooked(recipe_id,count,last_cooked_at) VALUES(?,1,?) ON CONFLICT(recipe_id) DO UPDATE SET count=cooked.count+1,last_cooked_at=excluded.last_cooked_at", (recipe_id, now))
                    cooked_row = db.execute("SELECT count,last_cooked_at FROM cooked WHERE recipe_id=?", (recipe_id,)).fetchone()
                    db.commit()
                    return self.send_json({"ok": True, "count": cooked_row["count"], "lastCookedAt": cooked_row["last_cooked_at"]}, 201)
                elif self.path == "/api/notes":
                    kind = str(data.get("kind", ""))
                    text = str(data.get("text", "")).strip()
                    allowed_kinds = ("comment", "change") if is_editor_mode() else ("comment",)
                    if kind not in allowed_kinds or not text or len(text) > 8000:
                        raise ValueError("Ogiltig anteckning")
                    count = db.execute("SELECT COUNT(*) FROM notes WHERE recipe_id=? AND status!='deleted'", (recipe_id,)).fetchone()[0]
                    if count >= 1000:
                        return self.send_json({"error": "För många anteckningar för receptet"}, 409)
                    cursor = db.execute("INSERT INTO notes(recipe_id,kind,text,created_at) VALUES(?,?,?,?)", (recipe_id, kind, text, now))
                    db.commit()
                    return self.send_json({"ok": True, "id": cursor.lastrowid, "status": "open", "date": now[:10]}, 201)
                elif self.path == "/api/notes/status":
                    note_id = data.get("note_id")
                    if type(note_id) is not int or note_id <= 0:
                        raise ValueError("Ogiltigt antecknings-id")
                    status = data.get("status")
                    if status not in ("open", "resolved", "deleted"):
                        raise ValueError("Ogiltig anteckningsstatus")
                    if "text" in data:
                        text = str(data.get("text", "")).strip()
                        if not text or len(text) > 8000:
                            raise ValueError("Ogiltig anteckning")
                        cursor = db.execute("UPDATE notes SET status=?, text=? WHERE id=? AND recipe_id=?", (status, text, note_id, recipe_id))
                    else:
                        cursor = db.execute("UPDATE notes SET status=? WHERE id=? AND recipe_id=?", (status, note_id, recipe_id))
                    if cursor.rowcount == 0:
                        return self.send_json({"error": "Anteckningen hittades inte"}, 404)
                    db.commit()
                    return self.send_json({"ok": True, "id": note_id, "status": status}, 200)
                else:
                    return self.send_json({"error": "Saknas"}, 404)
                db.commit()
            return self.send_json({"ok": True}, 201)
        except (ValueError, TypeError, json.JSONDecodeError) as exc:
            return self.send_json({"error": str(exc)}, 400)


if __name__ == "__main__":
    connect().close()
    migrate_legacy_recipes()
    install_sound()
    TIMER_ENGINE = TimerEngine(DB, timer_definition)
    TIMER_ENGINE.start(ALARM_BRIDGE)
    threading.Thread(target=sync_loop, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", 8099), Handler).serve_forever()

