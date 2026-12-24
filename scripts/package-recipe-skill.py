"""Build and verify both the owner and guest portable skills from a single maintained source."""
from pathlib import Path
import re
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "skills/create-le-carnet-recipe"
OWNER_TARGET = ROOT / "skill-packages/create-le-carnet-recipe"
GUEST_TARGET = ROOT / "skill-packages/create-le-carnet-recipe-guest"
GUEST_EXCLUDED_REFS = {"references/uppdatera-befintligt-recept.md", "references/github-publicering.md"}
GUEST_EXCLUDED_SCRIPTS = {"scripts/verify-recipe-update.mjs", "scripts/publish-recipe.mjs"}


def replace_exact(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise RuntimeError(f"Kunde inte härleda gästskillen ({label}): förväntat stycke saknas i källan.")
    return text.replace(old, new, 1)


def parse_version_and_date(skill_md: str) -> tuple[int, tuple[int, int, int, int, int, int]]:
    match = re.search(r"\*\(Skillpaket v(\d+)\s+[–-]\s+(\d{4})-(\d{2})-(\d{2})\)\*", skill_md)
    if not match:
        raise RuntimeError("Kunde inte läsa version/datum ur skills/create-le-carnet-recipe/SKILL.md")
    version = int(match.group(1))
    stamp = (int(match.group(2)), int(match.group(3)), int(match.group(4)), 0, 0, 0)
    return version, stamp


def build_guest_skill_md(owner_md: str, version: int) -> bytes:
    guest = owner_md
    guest = replace_exact(
        guest,
        "name: create-le-carnet-recipe\n",
        "name: create-le-carnet-recipe-guest\n",
        "frontmatter name",
    )
    guest = replace_exact(
        guest,
        "description: Skapa, bearbeta, paketera och validera svenska recept för Le Carnet du Nord med bilder. Använd automatiskt när användaren beskriver, klistrar in, diskuterar, ändrar eller godkänner ett recept i Le Carnet-sammanhang, även utan att uttryckligen be om skillen. Omvandla receptunderlaget till ett komplett granskningsutkast med makron, tider, fransk restaurangtitel, klassificering, allergener och bild; publicera aldrig utan separat uttryckligt godkännande.\n",
        "description: Skapa, bearbeta, paketera och validera nya svenska gästrecept för Le Carnet du Nord med bilder och skicka dem till inkorgen castiron79/le-carnet-inbox. Använd automatiskt när användaren beskriver, klistrar in, diskuterar, ändrar i sitt utkast eller godkänner ett nytt recept i Le Carnet-sammanhang. Publicera aldrig utan separat uttryckligt godkännande; befintliga recept i arkivet kan inte ändras.\n",
        "frontmatter description",
    )
    guest = replace_exact(
        guest,
        "- Börja omedelbart skapa eller uppdatera det kompletta granskningsutkastet.",
        "- Börja omedelbart skapa det kompletta granskningsutkastet (gästskillen skapar enbart nya recept; befintliga publicerade recept i Le Carnet kan aldrig ändras eller skrivas över).",
        "standardsvar",
    )
    guest = replace_exact(
        guest,
        "Vid hämtning eller validering av ett befintligt paket via GitHub, läs hämtningsavsnittet i `references/github-publicering.md`: bilder hämtas med uttrycklig base64-kodning och avkodas till ursprungliga bytes.\n\n"
        "1. Läs `references/recipe-schema.md` innan du skapar eller ändrar recept.\n"
        "   Om användaren vill uppdatera ett befintligt recept ska du även läsa och följa `references/uppdatera-befintligt-recept.md` innan något utkast skapas.",
        "Gästskillen skapar enbart **nya** recept och levererar dem till inkorgen `castiron79/le-carnet-inbox`, varifrån slussen automatiskt validerar och publicerar nya recept till alla Home Assistant Green-enheter. Om användaren ber om att ändra ett redan publicerat recept i Le Carnet ska du förklara att befintliga recept är skrivskyddade, men att ni kan skapa en egen ny variant med ett nytt unikt `id`.\n\n"
        "1. Läs `references/recipe-schema.md` innan du skapar receptet.",
        "arbetsflöde steg 1",
    )
    guest = replace_exact(
        guest,
        "11. När användaren uttryckligen ber att publicera till Le Carnet, läs `references/github-publicering.md`. I ChatGPT Work ska den aktiva GitHub-pluginen användas direkt; kräv inte lokal klon. Publicera till det privata recept-repot först efter lyckad validering. Ett vanligt önskemål om att skapa eller granska ett recept innebär inte tillstånd att skicka något externt.",
        "11. När användaren uttryckligen ber att publicera till Le Carnet, läs `references/github-publicering.md`. Använd den aktiva GitHub-anslutningen direkt (kräv inte lokal klon) och skicka paketet till det privata inkorgs-repot `castiron79/le-carnet-inbox` under `recipes/<recept-id>/` först efter lyckad validering. Ett vanligt önskemål om att skapa eller granska ett recept innebär inte tillstånd att skicka något externt.",
        "arbetsflöde steg 11",
    )
    guest = replace_exact(
        guest,
        "- Bevara `id` efter första publicering och uppdatera `updated_at` vid innehållsändring.\n"
        "- När ett befintligt recept uppdateras måste originalet först hämtas från receptarkivet. Skapa aldrig ett nytt recept eller nytt ID som reserv om originalet inte kan hittas.",
        "- Välj ett tydligt, unikt `id` (identiskt med `slug` och mappnamn). Skriv aldrig över ett befintligt recept; gästskillen får endast skicka in helt nya recept till `castiron79/le-carnet-inbox`.",
        "id-regler",
    )
    guest = replace_exact(
        guest,
        "Vid varje ändring av denna skill (instruktioner, referenser eller validatorer) ska källan i `skills/create-le-carnet-recipe/` uppdateras och `npm run package:skill` (`python3 scripts/package-recipe-skill.py`) köras så att **både** ägarskillen (`create-le-carnet-recipe-v<N>.zip`) och gästskillen (`create-le-carnet-recipe-guest-v<N>.zip` samt `create-le-carnet-recipe-guest-latest.zip`) byggs om till exakt samma version, följt av uppdatering av den lokalt installerade skillen.",
        "Denna gästskill genereras automatiskt från huvudskillen i `castiron79/le-carnet-du-nord` så att samtliga recept- och bildregler hålls identiska.",
        "underhållsregel",
    )
    if "uppdatera-befintligt-recept" in guest or "le-carnet-recipes" in guest:
        raise RuntimeError("Gästskillens SKILL.md innehåller otillåten referens till uppdatering eller le-carnet-recipes")
    if f"*(Skillpaket v{version} –" not in guest:
        raise RuntimeError("Gästskillens SKILL.md saknar synkroniserad versionsmarkering")
    return guest.encode("utf-8")


def build_guest_openai_yaml() -> bytes:
    return (
        'interface:\n'
        '  display_name: "Skapa Le Carnet-gästrecept"\n'
        '  short_description: "Skapa ett nytt granskat recept för Le Carnet du Nord"\n'
        '  default_prompt: "Använd $create-le-carnet-recipe-guest för att skapa ett komplett granskningsutkast av ett nytt recept och skicka det till castiron79/le-carnet-inbox först efter mitt uttryckliga godkännande."\n'
        'policy:\n'
        '  allow_implicit_invocation: true\n'
    ).encode("utf-8")


def build_guest_github_publishing_md() -> bytes:
    return (
        "# Publicering av gästrecept till inkorgen på GitHub\n\n"
        "Målarkivet för gästrecept till Le Carnet du Nord är det privata inkorgs-repot `castiron79/le-carnet-inbox` på grenen `main`.\n\n"
        "Gästskillen skapar enbart **nya** recept. Befintliga recept i huvudarkivet kan aldrig ändras eller skrivas över via inkorgen.\n\n"
        "## Välj publiceringsväg\n\n"
        "1. Om GitHub-anslutningen är tillgänglig i den aktuella sessionen ska den användas direkt. Kräv då aldrig en lokal klon.\n"
        "2. Om GitHub-anslutningen saknas ska du säga att användaren behöver aktivera sin GitHub-anslutning i den aktuella sessionen.\n"
        "3. Använd `scripts/publish-recipe.mjs` endast i en lokal terminalmiljö där en riktig Git-klon av `castiron79/le-carnet-inbox` redan finns.\n\n"
        "När användaren uttryckligen ber att publicera:\n\n"
        "1. Kontrollera att receptet har status `published`; ändra aldrig från `review` utan användarens uttryckliga godkännande.\n"
        "2. Kör receptvalidatorn (`node scripts/validate-recipe.mjs <receptmapp>`). Alla fel måste vara lösta.\n"
        "3. Beräkna SHA-256 för varje fil i receptpaketet direkt efter lyckad validering. Från denna punkt är paketet låst: ingen text, metadata, mängd, makro eller bild får regenereras, räknas om eller formateras om.\n"
        "4. Kontrollera med läsoperationer att `castiron79/le-carnet-inbox` (`main`) är åtkomligt, att katalogen `recipes/<recept-id>/` **inte** redan finns i inkorgen och att `<recept-id>` inte redan är listat som publicerat i `PROCESSED.md`. Om det redan finns: stoppa och föreslå ett nytt unikt receptnamn/slug istället för att skriva över.\n"
        "5. Skicka hela den nya katalogen under `recipes/<recept-id>/` (`recipe.md`, `hero.webp`, `timers.json`, valfri `quantities.json` samt valfri `illustrations.json` med stegbilder).\n"
        "6. Använd GitHub-anslutningens blob-, tree-, commit- och ref-funktioner när paketet innehåller binära bilder. Skapa blobbar direkt från de låsta filbytesen, bygg ett träd ovanpå aktuell `main`, skapa en enda commit med meddelandet `Nytt gästrecept: <recept-id>` och flytta `main` med fast-forward. Ändra aldrig `PROCESSED.md`, `README.md` eller andra mappar under `recipes/`.\n"
        "7. Rapportera den skapade Git-revisionen och berätta för användaren att Le Carnets automatiska sluss kontrollerar, importerar och synkar ut det nya receptet till alla Home Assistant Green-enheter inom cirka 10–15 minuter (status loggas i `PROCESSED.md`). Använd aldrig force-push.\n\n"
        "Använd aldrig en skrivoperation före användarens uttryckliga publiceringsgodkännande. En begäran om granskning eller ändring ger inte publiceringstillstånd.\n\n"
        "## Bildgranskningsgrind\n\n"
        "Alla föreslagna stegbilder samt Hero ska visas för användaren och vara uttryckligen godkända innan paketet hash-låses och skickas. När användaren väljer att lägga till, ta bort eller göra om en bild måste hela den uppdaterade uppsättningen granskas på nytt. `illustrations.json`, bilder och captions ingår i exakt samma byte-låsta publiceringscommit. Skapa aldrig en ny bild efter låsningen.\n\n"
        "## Obligatorisk timerkontroll\n\n"
        "Granska alla steg och inkludera `timers.json` i samma receptmapp som övriga filer. Kör den aktuella validatorn före låsning av publiceringspaketet; den stoppar saknat manifest och saknade uttryckliga stegtider. Publicera även timerfilen med exakt de validerade filbytesen.\n\n"
        "## Paketkontroll\n\n"
        "Läs `recipe-files.md`. Endast godkända receptfiler och refererade bilder får ingå. Validatorn avvisar okända filer, länkar, underkataloger och felaktiga bildformat före publicering. Förvara granskningsunderlag och originalbilder utanför paketet. Använd `hero.webp` för huvudbilden.\n"
    ).encode("utf-8")


def build_guest_publish_mjs(owner_js: str) -> bytes:
    guest_js = replace_exact(
        owner_js,
        "rmSync(target, { recursive: true, force: true });",
        "if (existsSync(target)) throw new Error(`Recept-ID finns redan i inkorgen: ${id}. Välj ett nytt unikt recept-ID.`);",
        "publish-recipe.mjs no-overwrite guard",
    )
    guest_js = replace_exact(
        guest_js,
        "`Publicera recept: ${id}`",
        "`Nytt gästrecept: ${id}`",
        "publish-recipe.mjs commit message",
    )
    return guest_js.encode("utf-8")


def expected_packages() -> tuple[int, tuple[int, int, int, int, int, int], dict[str, bytes], dict[str, bytes]]:
    owner_md = (SOURCE / "SKILL.md").read_text(encoding="utf-8")
    version, stamp = parse_version_and_date(owner_md)

    owner_files: dict[str, bytes] = {
        "SKILL.md": (SOURCE / "SKILL.md").read_bytes(),
        "agents/openai.yaml": (SOURCE / "agents/openai.yaml").read_bytes(),
    }
    for rel_dir, pattern in (("references", "*.md"), ("scripts", "*.mjs")):
        for path in sorted((SOURCE / rel_dir).glob(pattern)):
            rel = str(path.relative_to(SOURCE)).replace("\\", "/")
            owner_files[rel] = path.read_bytes()

    guest_files: dict[str, bytes] = {
        "SKILL.md": build_guest_skill_md(owner_md, version),
        "agents/openai.yaml": build_guest_openai_yaml(),
        "references/github-publicering.md": build_guest_github_publishing_md(),
        "scripts/publish-recipe.mjs": build_guest_publish_mjs((SOURCE / "scripts/publish-recipe.mjs").read_text(encoding="utf-8")),
    }
    for rel, data in owner_files.items():
        if rel in ("SKILL.md", "agents/openai.yaml") or rel in GUEST_EXCLUDED_REFS or rel in GUEST_EXCLUDED_SCRIPTS:
            continue
        guest_files[rel] = data

    return version, stamp, owner_files, guest_files


def write_dir(target: Path, files: dict[str, bytes]) -> None:
    if target.exists():
        shutil.rmtree(target)
    for rel, data in sorted(files.items()):
        dest = target / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)


def write_zip(zip_path: Path, prefix: str, files: dict[str, bytes], stamp: tuple[int, int, int, int, int, int]) -> None:
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for rel, data in sorted(files.items()):
            info = zipfile.ZipInfo(f"{prefix}/{rel}", stamp)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, data)


def verify_dir(target: Path, files: dict[str, bytes], label: str) -> list[str]:
    errors: list[str] = []
    if not target.is_dir():
        return [f"{label}: katalog saknas ({target.relative_to(ROOT)})"]
    actual = {
        str(p.relative_to(target)).replace("\\", "/"): p.read_bytes()
        for p in sorted(target.rglob("*"))
        if p.is_file()
    }
    for rel in sorted(set(files) - set(actual)):
        errors.append(f"{label}: saknar fil {rel}")
    for rel in sorted(set(actual) - set(files)):
        errors.append(f"{label}: oväntad extra fil {rel}")
    for rel in sorted(set(files) & set(actual)):
        if actual[rel] != files[rel]:
            errors.append(f"{label}: innehåll avviker för {rel}")
    return errors


def verify_zip(zip_path: Path, prefix: str, files: dict[str, bytes]) -> list[str]:
    if not zip_path.is_file():
        return [f"ZIP saknas: {zip_path.relative_to(ROOT)}"]
    expected = {f"{prefix}/{rel}": data for rel, data in files.items()}
    errors: list[str] = []
    with zipfile.ZipFile(zip_path, "r") as archive:
        if archive.testzip() is not None:
            return [f"Korrupt ZIP: {zip_path.relative_to(ROOT)}"]
        actual = {name: archive.read(name) for name in archive.namelist() if not name.endswith("/")}
    for name in sorted(set(expected) - set(actual)):
        errors.append(f"{zip_path.name}: saknar {name}")
    for name in sorted(set(actual) - set(expected)):
        errors.append(f"{zip_path.name}: oväntad fil {name}")
    for name in sorted(set(expected) & set(actual)):
        if actual[name] != expected[name]:
            errors.append(f"{zip_path.name}: innehåll avviker för {name}")
    return errors


def main() -> int:
    check_only = "--check" in sys.argv[1:]
    app_contracts = (
        ("app/quantity-references.mjs", "scripts/quantity-references.mjs"),
        ("app/step-timers.mjs", "scripts/step-timers.mjs"),
    )

    if check_only:
        errors: list[str] = []
        for app_rel, skill_rel in app_contracts:
            if (ROOT / app_rel).read_bytes() != (SOURCE / skill_rel).read_bytes():
                errors.append(f"Appkontrakt ur synk: {app_rel} != skills/create-le-carnet-recipe/{skill_rel}")
        version, _stamp, owner_files, guest_files = expected_packages()
        errors += verify_dir(OWNER_TARGET, owner_files, "skill-packages/create-le-carnet-recipe")
        errors += verify_dir(GUEST_TARGET, guest_files, "skill-packages/create-le-carnet-recipe-guest")
        errors += verify_zip(ROOT / f"skill-packages/create-le-carnet-recipe-v{version}.zip", "create-le-carnet-recipe", owner_files)
        errors += verify_zip(ROOT / f"skill-packages/create-le-carnet-recipe-guest-v{version}.zip", "create-le-carnet-recipe-guest", guest_files)
        errors += verify_zip(ROOT / "skill-packages/create-le-carnet-recipe-guest-latest.zip", "create-le-carnet-recipe-guest", guest_files)
        if errors:
            print("Skillpaketen (ägar- och gästskill) är inte synkroniserade! Kör `npm run package:skill`.", file=sys.stderr)
            for err in errors:
                print(f" - {err}", file=sys.stderr)
            return 1
        print(f"Skillkontroll godkänd för v{version}: ägarskill ({len(owner_files)} filer) och gästskill ({len(guest_files)} filer) är i exakt synk.")
        return 0

    for app_rel, skill_rel in app_contracts:
        shutil.copyfile(ROOT / app_rel, SOURCE / skill_rel)

    version, stamp, owner_files, guest_files = expected_packages()
    write_dir(OWNER_TARGET, owner_files)
    write_dir(GUEST_TARGET, guest_files)
    write_zip(ROOT / f"skill-packages/create-le-carnet-recipe-v{version}.zip", "create-le-carnet-recipe", owner_files, stamp)
    write_zip(ROOT / f"skill-packages/create-le-carnet-recipe-guest-v{version}.zip", "create-le-carnet-recipe-guest", guest_files, stamp)
    write_zip(ROOT / "skill-packages/create-le-carnet-recipe-guest-latest.zip", "create-le-carnet-recipe-guest", guest_files, stamp)
    print(f"Packaged v{version}: owner ({len(owner_files)} files) + guest ({len(guest_files)} files) + guest-latest.zip")
    return 0


if __name__ == "__main__":
    sys.exit(main())
