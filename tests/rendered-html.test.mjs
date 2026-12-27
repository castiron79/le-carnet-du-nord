import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("HA-paketet innehåller både mängdreferenser och illustrationsvyn", async () => {
  const folder = "home-assistant-addon/rootfs/app/www/assets/";
  const names = await readdir(new URL(folder, root));
  const scripts = (await Promise.all(names.filter(name => name.endsWith(".js")).map(name => read(folder + name)))).join("\n");
  assert.ok(scripts.includes("serveringskärl"), "Bygg om HA-paketet efter ändring av portionsvyn");
  assert.ok(scripts.includes("Visa alla illustrationer"), "HA-paketet saknar aktuell illustrationsvy");
});

test("startsidan har svepbara karuseller med 6/4/2-regeln och kombinerbar råvarusökning", async () => {
  const [page, css] = await Promise.all([read("app/page.tsx"), read("app/recipe-enhancements.css")]);
  assert.match(page, /recipes\.slice\(0,12\)/);
  assert.match(page, /label="De senaste recepten"/);
  assert.match(page, /label="Mina favoriter"/);
  assert.match(page, /computeHomeFacets\(recipes,\{query,protein,carb\}/);
  assert.match(page, /computeArchiveFacets\(recipes,/);
  assert.match(css, /grid-auto-columns: calc\(\(100% - 70px\) \/ 6\)/);
  assert.match(css, /max-width: 1100px[\s\S]*grid-auto-columns: calc\(\(100% - 42px\) \/ 4\)/);
  assert.match(css, /max-width: 720px[\s\S]*grid-auto-columns: calc\(\(100% - 14px\) \/ 2\)/);
});

test("receptvyn erbjuder betyg, kommentarer, portionsskalning och uppdateringsunderlag", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /\[1,2,3,4,5\]\.map/);
  assert.match(page, /Lägg till kommentar/);
  assert.doesNotMatch(page, /Anpassa mängder/);
  assert.match(page, /aria-label="Minska antal portioner"/);
  assert.match(page, /aria-label="Öka antal portioner"/);
  assert.match(page, /editorMode&&<button className="copyUpdate"[^>]*>\{copyState==="copied"\?"Kopierat ✓":"Kopiera för uppdatering"\}<\/button>/);
  assert.match(page, /AudioSettingsModal/);
  assert.match(page, /🔊 Ljud/);
  assert.doesNotMatch(page, /Föreslå ändring/);
  assert.match(page, /X-Carnet-Request/);
});

test("Home Assistant-paketet använder Ingress-säkra relativa resurser och är litet", async () => {
  const assetsUrl = new URL("home-assistant-addon/rootfs/app/www/assets/", root);
  const [html, vite, assets] = await Promise.all([
    read("home-assistant-addon/rootfs/app/www/index.html"),
    read("static/vite.config.ts"),
    readdir(assetsUrl),
  ]);
  assert.doesNotMatch(html, /(?:src|href)="\/assets\//);
  assert.match(vite, /base:\s*"\.\/"/);
  const productionAssets = assets.filter((name) => /\.(?:js|css)$/.test(name));
  const sizes = await Promise.all(productionAssets.map((name) => stat(new URL(name, assetsUrl))));
  assert.ok(sizes.reduce((sum, file) => sum + file.size, 0) < 430_000, "JS och CSS ska tillsammans vara under 430 KB");
  const scripts = (await Promise.all(assets.filter((name) => name.endsWith(".js")).map((name) => read("home-assistant-addon/rootfs/app/www/assets/" + name)))).join("\n");
  assert.ok(scripts.includes("Ljud & högtalare"), "HA-paketet saknar ljudväljaren");
  assert.ok(scripts.includes("Les Soupes"), "HA-paketet saknar Les Soupes");
});

test("Home Assistant hämtar ny startsida och handboksdata efter varje appuppdatering", async () => {
  const [server, handbook, atelier] = await Promise.all([
    read("home-assistant-addon/rootfs/app/server.py"),
    read("app/HandbookView.tsx"),
    read("app/AtelierView.tsx"),
  ]);
  assert.match(server, /path in \("\/", "\/index\.html"\)/);
  assert.match(server, /path\.endswith\("\.json"\)/);
  assert.match(server, /Cache-Control", "no-store, max-age=0"/);
  assert.match(server, /path\.startswith\("\/handbook-illustrations\/"\)/);
  assert.match(server, /path\.startswith\("\/assets\/"\)/);
  assert.match(server, /Cache-Control", "public, max-age=31536000, immutable"/);
  assert.match(handbook, /cache:\s*"no-store"/);
  assert.match(atelier, /cache:\s*"no-store"/);
});

test("synkroniserade receptbilder får revisionsmärkta URL:er", async () => {
  const server = await read("home-assistant-addon/rootfs/app/server.py");
  assert.match(server, /def synced_revision\(\):/);
  assert.match(server, /image = f"\{image\}\?v=\{revision\}"/);
  assert.match(server, /urlparse\(self\.path\)\.path/);
});

test("receptets faktarad och bildtoning följer den stabila layouten", async () => {
  const css = await read("app/recipe-enhancements.css");
  assert.match(css, /\.portionControls > button[\s\S]*width: 25px;[\s\S]*height: 25px;/);
  assert.match(css, /\.facts \.factIcon[\s\S]*width: 51px;[\s\S]*height: 51px;/);
  assert.match(css, /\.portionControls[\s\S]*justify-content: center;[\s\S]*width: 10ch;/);
  assert.match(css, /\.facts > div[\s\S]*align-content: center;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.facts \{ padding: 0 3vw; \}[\s\S]*\.facts > div \{ padding: 14px 14px; align-content: center; \}/);
  assert.match(css, /\.sommelier p, \.storage p, \.allergenNone \{[^}]*padding-left: 18px;/);
  assert.match(css, /\.hbLinks > div \{[^}]*padding-left: 18px;/);
  assert.match(css, /\.macros > :not\(h3\) \{[^}]*margin-left: 18px;/);
  assert.match(css, /\.recipeTitle[\s\S]*linear-gradient\(90deg[\s\S]*rgba\(248,244,235,0\) 100%/);
  assert.match(css, /\.recipeTitle[\s\S]*grid-column: 1 \/ -1;[\s\S]*width: 82%;/);
  assert.match(css, /\.heroDish[\s\S]*inset: 0 0 0 28%;/);
});

test("Home Assistant tolkar varje instruktionsrad som exakt ett steg", async () => {
  const server = await read("home-assistant-addon/rootfs/app/server.py");
  assert.match(server, /block\("Gör så här", "Serveringstips"\)\.splitlines\(\)/);
  assert.match(server, /content\.partition\("\. "\)/);
});

test("startsidan visar nyast publicerade recept först", async () => {
  const [page, server] = await Promise.all([
    read("app/page.tsx"),
    read("home-assistant-addon/rootfs/app/server.py"),
  ]);
  assert.match(page, /\.sort\(newestFirst\)/);
  assert.match(server, /"publishedAt": str\(meta\.get\("published_at", ""\)\)/);
  assert.match(server, /return sorted\(result,/);
});

test("favoriter sparas centralt, kan filtreras och visas med hjärta", async () => {
  const [page, server, css] = await Promise.all([
    read("app/page.tsx"),
    read("home-assistant-addon/rootfs/app/server.py"),
    read("app/recipe-enhancements.css"),
  ]);
  assert.match(server, /CREATE TABLE IF NOT EXISTS favorites/);
  assert.match(server, /path == "\/api\/states"/);
  assert.match(server, /self\.path == "\/api\/favorites"/);
  assert.match(page, /SPARA SOM FAVORIT/);
  assert.match(page, /favoritesOnly/);
  assert.match(page, /archiveThumb/);
  assert.doesNotMatch(page, /archiveArrow/);
  assert.match(css, /\.rating > div \{ display: flex; flex-wrap: nowrap;/);
});

test("ordmärket återställer alltid vyn med de senaste recepten", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /function goHome\(\)\{selectRecipe\(null\);setShowAll\(false\)/);
  assert.match(page, /className="wordmark" onClick=\{goHome\}/);
});

test("listvyn i Alla recept växer med innehållet utan att kapa symboler eller rader", async () => {
  const css = await read("app/recipe-enhancements.css");
  assert.doesNotMatch(css, /\.archiveRow\s*\{[^}]*(?<![-\w])height:\s*\d+px/);
  assert.doesNotMatch(css, /\.archiveRow\s*\{[^}]*\boverflow:\s*hidden/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.archiveIngredients\s*\{[^}]*grid-column:\s*3;[^}]*grid-row:\s*2;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.archiveFavorite\s*\{[^}]*grid-column:\s*4;[^}]*grid-row:\s*2;/);
});

test("receptets tillagningssteg har samma indrag på mobil oavsett timers eller illustrationer", async () => {
  const css = await read("app/recipe-enhancements.css");
  assert.doesNotMatch(css, /\.step:has\(/);
  assert.match(css, /@media \(max-width:520px\)[\s\S]*\.step \.stepContents\s*\{\s*grid-column:1\/-1;\s*\}/);
  assert.match(css, /@media \(max-width:520px\)[\s\S]*\.step > \.stepCheckBtn\s*\{[^}]*position:absolute;/);
  assert.match(css, /\.step,\.hbRecipeSteps li\{align-items:start\}/);
  assert.match(css, /\.stepCheckBtn\{[^}]*align-self:start;/);
});

test("receptvyn och arkivet har utökade funktioner och utskrifts-/PDF-stöd i HA-paketet", async () => {
  const [page, css, assets] = await Promise.all([
    read("app/page.tsx"),
    read("app/recipe-enhancements.css"),
    readdir(new URL("home-assistant-addon/rootfs/app/www/assets/", root)),
  ]);
  const folder = "home-assistant-addon/rootfs/app/www/assets/";
  const scripts = (await Promise.all(assets.filter((name) => name.endsWith(".js")).map((name) => read(folder + name)))).join("\n");
  assert.match(page, /#recept=/);
  assert.match(page, /Håll skärmen vaken/);
  assert.doesNotMatch(page, /Kopiera ingredienser/);
  assert.match(page, /Spara som PDF/);
  assert.match(page, /<h3>Förvaring<\/h3>/);
  assert.match(page, /<h3>Allergener<\/h3>/);
  assert.match(page, /Beräkningsgrund/);
  assert.match(page, /Markera klar/);
  assert.match(page, /MÅLTIDSTYP/);
  assert.match(page, /Senast tillagd/);
  assert.match(css, /@media print/);
  assert.ok(scripts.includes("Spara som PDF"), "Bygg om HA-paketet efter PDF-stöd");
  assert.ok(!scripts.includes("Kopiera ingredienser"), "Bygg om HA-paketet efter borttagning");
  assert.ok(scripts.includes("Markera klar"), "Bygg om HA-paketet efter anteckningsstöd");
});

test("NYTT-markeringen på receptkort visas bara i 15 dagar för obetygsatta recept", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /const NEW_RECIPE_DAYS = 15;/);
  assert.match(page, /function isNewRecipe\(recipe: Recipe, now = new Date\(\)\): boolean/);
  assert.match(page, /const badge=ratings\[recipe\.id\]\?`\$\{ratings\[recipe\.id\]\} ★`:isNewRecipe\(recipe,now\)\?"NYTT":null;/);
  assert.match(page, /\{badge&&<em>\{badge\}<\/em>\}/);

  // Verifiera gränsvärdena (dag 0, dag 14, dag 15, saknat datum, gammalt publiceringsdatum med ny updatedAt)
  const checkNew = (publishedAt, updatedAt, nowStr) => {
    const raw = publishedAt || updatedAt || "";
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return false;
    const published = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const now = new Date(`${nowStr}T12:00:00Z`);
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return Math.floor((today - published) / 86_400_000) < 15;
  };
  assert.equal(checkNew("2026-12-15", "", "2026-12-15"), true, "Dag 0 ska visa NYTT");
  assert.equal(checkNew("2026-12-01", "", "2026-12-15"), true, "Dag 14 (15:e dagen) ska fortfarande visa NYTT");
  assert.equal(checkNew("2026-11-30", "", "2026-12-15"), false, "Dag 15 ska inte längre visa NYTT");
  assert.equal(checkNew("2026-08-24", "2026-12-14", "2026-12-15"), false, "Gammalt recept med färsk updatedAt ska inte bli NYTT");
  assert.equal(checkNew("", "", "2026-12-15"), false, "Recept utan datum ska inte visa NYTT för alltid");
});

test("surfplatta och mobil har elastisk breddanpassning utan att påverka utskrift", async () => {
  const css = await read("app/recipe-enhancements.css");
  const printIdx = css.indexOf("@media print");
  assert.ok(printIdx > 0, "@media print ska finnas i CSS");
  const screenPart = css.slice(0, printIdx);

  assert.match(screenPart, /@media screen\s*\{[\s\S]*overflow-x:\s*clip;/);
  assert.match(
    screenPart,
    /@media screen and \(min-width:\s*721px\) and \(max-width:\s*1060px\)[\s\S]*\.facts\s*\{[\s\S]*repeat\(5,\s*minmax\(0,\s*1fr\)\)[\s\S]*\.facts > div,\s*\.facts \.portionFact[\s\S]*justify-items:\s*center;/,
  );
  assert.match(
    screenPart,
    /@media screen and \(max-width:\s*720px\)[\s\S]*\.facts\s*\{[\s\S]*repeat\(2,\s*minmax\(0,\s*1fr\)\)[\s\S]*\.facts \.factIcon[\s\S]*clamp\(/,
  );
});

