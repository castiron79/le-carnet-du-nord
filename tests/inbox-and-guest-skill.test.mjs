import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { importInboxRecipes } from "../scripts/import-inbox-recipes.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PIXEL_WEBP = resolve(ROOT, "tests/fixtures/recipe-files/pixel.webp");

function runGit(cwd, args) {
  const res = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr || res.stdout || `git ${args[0]} failed`);
  return res.stdout.trim();
}

function initTempGitRepo(root, name) {
  const dir = join(root, name);
  mkdirSync(join(dir, "recipes"), { recursive: true });
  runGit(dir, ["init", "-b", "main"]);
  runGit(dir, ["config", "user.name", "Test User"]);
  runGit(dir, ["config", "user.email", "test@example.com"]);
  writeFileSync(join(dir, "recipes/.gitkeep"), "", "utf8");
  return dir;
}

function writeValidRecipe(folder, slug, title = "Stekt lax med dill", extraMd = "") {
  mkdirSync(folder, { recursive: true });
  cpSync(PIXEL_WEBP, join(folder, "hero.webp"));
  writeFileSync(
    join(folder, "quantities.json"),
    JSON.stringify({
      version: 1,
      quantities: [
        { id: "lax", amount: 600, unit: "g", name: "laxfilé" },
        { id: "smor", amount: 25, unit: "g", name: "smör" },
      ],
    }, null, 2),
    "utf8",
  );
  writeFileSync(
    join(folder, "timers.json"),
    JSON.stringify({
      version: 1,
      timers: [{ id: "steka-lax", step: 1, seconds: 240, label: "Stek laxen" }],
    }, null, 2),
    "utf8",
  );
  writeFileSync(
    join(folder, "recipe.md"),
    `---
schema_version: 1
id: ${slug}
slug: ${slug}
title: ${title}
restaurant_title: Saumon poêlé à l'aneth
summary: Saftig stekt lax med brynt smör och färsk dill.
status: published
published_at: 2026-12-24
updated_at: 2026-12-24
servings: 4
prep_minutes: 10
cook_minutes: 10
total_minutes: 20
protein_group: fisk
carb_group: potatis
meal_type: middag
tags: [snabbt, vardag]
allergens: [fisk, mjölk]
sommelier: Ett friskt vitt vin med tydlig syra.
hero_image: hero.webp
hero_alt: Stekt lax med dill
nutrition:
  basis: per portion
  kcal: 420
  protein_g: 34
  carbs_g: 2
  fat_g: 30
  fiber_g: 0
  method: Beräknat på råa vikter.
---

# ${title}

## Ingredienser

### Lax
- {{q:lax}}
- {{q:smor}}
- Nymalen svartpeppar efter smak

## Gör så här
1. **Stek laxen.** Smält {{q:smor}} i en panna och stek {{q:lax}} i 4 minuter tills den får fin yta.${extraMd}

## Serveringstips
- Servera med kokt potatis.

## Varför det blir så gott
- Snabb stekning i smör håller laxen saftig.

## Förvaring
Förvara kallt i upp till 2 dagar.
`,
    "utf8",
  );
}

test("inkorgsslussen importerar nya godkända recept och loggar kvitto i PROCESSED.md", async () => {
  const work = mkdtempSync(join(tmpdir(), "carnet-inbox-valid-"));
  try {
    const recipesRepo = initTempGitRepo(work, "recipes-repo");
    runGit(recipesRepo, ["add", "-A"]);
    runGit(recipesRepo, ["commit", "-m", "init"]);

    const inboxRepo = initTempGitRepo(work, "inbox-repo");
    writeFileSync(join(inboxRepo, "PROCESSED.md"), "# Behandlade inkorgsrecept\n\n## Logg\n", "utf8");
    writeValidRecipe(join(inboxRepo, "recipes/gast-lax"), "gast-lax");
    runGit(inboxRepo, ["add", "-A"]);
    runGit(inboxRepo, ["commit", "-m", "Nytt gästrecept: gast-lax"]);

    const result = await importInboxRecipes({
      inboxRepo,
      recipesRepo,
      now: new Date("2026-12-24T10:00:00Z"),
    });

    assert.equal(result.imported.length, 1, `Förväntade 1 importerat recept, avvisade: ${JSON.stringify(result.rejected)}`);
    assert.equal(result.imported[0].slug, "gast-lax");
    assert.equal(result.rejected.length, 0);
    assert.ok(existsSync(join(recipesRepo, "recipes/gast-lax/recipe.md")));
    assert.ok(!existsSync(join(inboxRepo, "recipes/gast-lax")));
    assert.ok(existsSync(join(inboxRepo, "recipes/.gitkeep")));
    const log = readFileSync(join(inboxRepo, "PROCESSED.md"), "utf8");
    assert.match(log, /`gast-lax` · \*\*Publicerad ✓\*\*/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("inkorgsslussen blockerar ändring av befintliga recept och återupplivning av raderade recept", async () => {
  const work = mkdtempSync(join(tmpdir(), "carnet-inbox-protect-"));
  try {
    const recipesRepo = initTempGitRepo(work, "recipes-repo");
    writeValidRecipe(join(recipesRepo, "recipes/befintligt-recept"), "befintligt-recept", "Originalrätt");
    writeValidRecipe(join(recipesRepo, "recipes/gammalt-recept"), "gammalt-recept", "Gammal rätt");
    runGit(recipesRepo, ["add", "-A"]);
    runGit(recipesRepo, ["commit", "-m", "lägg till två recept"]);

    // Radera gammalt-recept ur receptarkivet
    runGit(recipesRepo, ["rm", "-rf", "recipes/gammalt-recept"]);
    runGit(recipesRepo, ["commit", "-m", "ta bort gammalt recept"]);
    const headBefore = runGit(recipesRepo, ["rev-parse", "HEAD"]);
    const originalContent = readFileSync(join(recipesRepo, "recipes/befintligt-recept/recipe.md"), "utf8");

    const inboxRepo = initTempGitRepo(work, "inbox-repo");
    writeFileSync(join(inboxRepo, "PROCESSED.md"), "# Behandlade inkorgsrecept\n\n## Logg\n", "utf8");
    writeValidRecipe(join(inboxRepo, "recipes/befintligt-recept"), "befintligt-recept", "Försök att skriva över");
    writeValidRecipe(join(inboxRepo, "recipes/gammalt-recept"), "gammalt-recept", "Försök att återuppliva");
    runGit(inboxRepo, ["add", "-A"]);
    runGit(inboxRepo, ["commit", "-m", "gästförsök"]);

    const result = await importInboxRecipes({
      inboxRepo,
      recipesRepo,
      now: new Date("2026-12-24T10:05:00Z"),
    });

    assert.equal(result.imported.length, 0);
    assert.equal(result.rejected.length, 2);
    assert.equal(runGit(recipesRepo, ["rev-parse", "HEAD"]), headBefore);
    assert.equal(readFileSync(join(recipesRepo, "recipes/befintligt-recept/recipe.md"), "utf8"), originalContent);
    assert.ok(!existsSync(join(recipesRepo, "recipes/gammalt-recept")));
    assert.ok(!existsSync(join(inboxRepo, "recipes/befintligt-recept")));
    assert.ok(!existsSync(join(inboxRepo, "recipes/gammalt-recept")));
    const log = readFileSync(join(inboxRepo, "PROCESSED.md"), "utf8");
    assert.match(log, /`befintligt-recept` · \*\*Avvisad\*\*/);
    assert.match(log, /`gammalt-recept` · \*\*Avvisad\*\*/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("inkorgsslussen avvisar ogiltiga paket utan att röra huvudarkivet", async () => {
  const work = mkdtempSync(join(tmpdir(), "carnet-inbox-invalid-"));
  try {
    const recipesRepo = initTempGitRepo(work, "recipes-repo");
    runGit(recipesRepo, ["add", "-A"]);
    runGit(recipesRepo, ["commit", "-m", "init"]);
    const headBefore = runGit(recipesRepo, ["rev-parse", "HEAD"]);

    const inboxRepo = initTempGitRepo(work, "inbox-repo");
    writeFileSync(join(inboxRepo, "PROCESSED.md"), "# Behandlade inkorgsrecept\n\n## Logg\n", "utf8");

    // 1. Extra otillåten fil
    const extraDir = join(inboxRepo, "recipes/med-skript");
    writeValidRecipe(extraDir, "med-skript");
    writeFileSync(join(extraDir, "hack.js"), "console.log(1);", "utf8");

    // 2. Status review (ej godkänd)
    const reviewDir = join(inboxRepo, "recipes/ej-godkand");
    writeValidRecipe(reviewDir, "ej-godkand");
    const reviewMd = readFileSync(join(reviewDir, "recipe.md"), "utf8").replace("status: published", "status: review");
    writeFileSync(join(reviewDir, "recipe.md"), reviewMd, "utf8");

    runGit(inboxRepo, ["add", "-A"]);
    runGit(inboxRepo, ["commit", "-m", "ogiltiga paket"]);

    const result = await importInboxRecipes({
      inboxRepo,
      recipesRepo,
      now: new Date("2026-12-24T10:10:00Z"),
    });

    assert.equal(result.imported.length, 0);
    assert.equal(result.rejected.length, 2);
    assert.equal(runGit(recipesRepo, ["rev-parse", "HEAD"]), headBefore);
    assert.ok(!existsSync(join(inboxRepo, "recipes/med-skript")));
    assert.ok(!existsSync(join(inboxRepo, "recipes/ej-godkand")));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("ägar- och gästskill är synkroniserade (v18) och gästskillen är strikt isolerad till inkorgen", () => {
  const check = spawnSync("python3", ["scripts/package-recipe-skill.py", "--check"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr || check.stdout);

  const inspect = spawnSync(
    "python3",
    [
      "-c",
      `
import zipfile, pathlib
root = pathlib.Path("skill-packages")
owner_z = zipfile.ZipFile(root / "create-le-carnet-recipe-v18.zip")
guest_z = zipfile.ZipFile(root / "create-le-carnet-recipe-guest-v18.zip")
latest_z = zipfile.ZipFile(root / "create-le-carnet-recipe-guest-latest.zip")
assert owner_z.testzip() is None
assert guest_z.testzip() is None
assert latest_z.testzip() is None
guest_names = set(guest_z.namelist())
assert guest_names == set(latest_z.namelist())
assert "create-le-carnet-recipe-guest/references/uppdatera-befintligt-recept.md" not in guest_names
assert "create-le-carnet-recipe-guest/scripts/verify-recipe-update.mjs" not in guest_names
guest_skill = guest_z.read("create-le-carnet-recipe-guest/SKILL.md").decode("utf-8")
guest_pub = guest_z.read("create-le-carnet-recipe-guest/references/github-publicering.md").decode("utf-8")
assert "castiron79/le-carnet-inbox" in guest_skill
assert "castiron79/le-carnet-inbox" in guest_pub
assert "le-carnet-recipes" not in guest_skill
assert "le-carnet-recipes" not in guest_pub
`,
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  assert.equal(inspect.status, 0, inspect.stderr || inspect.stdout);
});
