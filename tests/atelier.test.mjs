import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("atelier-data.json är giltig, synkroniserad och innehåller utökade vardags- och bistroval i kategorierna 1–3", async () => {
  const [pub, stat, handbookRaw] = await Promise.all([
    read("public/atelier-data.json"),
    read("static/public/atelier-data.json"),
    read("public/handbook-data.json"),
  ]);
  assert.equal(stat, pub, "static/public/atelier-data.json måste matcha public/atelier-data.json");
  assert.doesNotMatch(pub, /[½¼¾]/, "atelier-data.json ska använda svenska decimaltal istället för bråktecken");

  const data = JSON.parse(pub);
  const handbook = JSON.parse(handbookRaw);
  const savoirIds = new Set(handbook.savoir.map((s) => s.id));
  const dinnerSauces = handbook.sauces.filter(
    (s) => s.recipe && s.id !== "gastrique" && s.category !== "Efterrättssåser"
  );

  assert.equal("sauces" in data, false, "Kategori 4 ska spegla faktiska såsrecept från Les Sauces, inte hårdkodade såser i atelier-data.json");
  assert.ok(Array.isArray(data.proteins) && data.proteins.length >= 50, `Förväntade minst 50 proteiner, fick ${data.proteins?.length}`);
  assert.ok(Array.isArray(data.carbs) && data.carbs.length >= 35, `Förväntade minst 35 kolhydrater, fick ${data.carbs?.length}`);
  assert.ok(Array.isArray(data.vegetables) && data.vegetables.length >= 35, `Förväntade minst 35 grönsaker, fick ${data.vegetables?.length}`);

  const proteinIds = new Set(data.proteins.map((p) => p.id));
  for (const expected of ["stekt-flaskkotlett", "stekt-falukorv", "svenska-kottbullar", "flankstek-bavette", "smorstekt-rodspatta"]) {
    assert.ok(proteinIds.has(expected), `Saknar förväntat protein: ${expected}`);
  }
  const carbIds = new Set(data.carbs.map((c) => c.id));
  for (const expected of ["kokt-potatis", "stuvade-makaroner", "rotmos", "pommes-fondantes", "puylinser-bistro"]) {
    assert.ok(carbIds.has(expected), `Saknar förväntad kolhydrat: ${expected}`);
  }
  const vegIds = new Set(data.vegetables.map((v) => v.id));
  for (const expected of ["smorslungade-grona-arter", "smorstekt-vitkal", "rarorda-lingon", "smorbraserad-fankal", "kokt-vit-sparris"]) {
    assert.ok(vegIds.has(expected), `Saknar förväntad grönsak: ${expected}`);
  }

  for (const key of ["proteins", "carbs", "vegetables"]) {
    const ids = new Set();
    for (const part of data[key]) {
      assert.ok(part.id && !ids.has(part.id), `Unikt id krävs i ${key}: ${part.id}`);
      ids.add(part.id);
      assert.ok(part.name && part.sub && part.tool && typeof part.minutes === "number" && part.minutes > 0);
      assert.ok(Array.isArray(part.ingredients) && part.ingredients.length >= 2);
      for (const [qty, unit, label] of part.ingredients) {
        assert.ok(typeof qty === "number" && qty > 0 && unit && label);
      }
      assert.ok(Array.isArray(part.steps) && part.steps.length >= 1);
      for (const sid of part.savoirIds || []) {
        assert.ok(savoirIds.has(sid), `Ogiltigt savoirId i ${key}/${part.id}: ${sid}`);
      }
    }
  }

  for (const protein of data.proteins) {
    const hints = protein.pairHints || [];
    const matched = dinnerSauces.filter((s) =>
      hints.some((h) => `${s.title} ${s.meta.pair} ${s.category}`.toLocaleLowerCase("sv").includes(h))
    );
    assert.ok(matched.length >= 4, `Protein ${protein.id} matchade för få såser (${matched.length})`);
  }
});

test("appen kopplar L’Atelier med hash-navigering, skalade såser, Gantt-tidslinje, ugnsvarning och enhetliga väljare", async () => {
  const [page, atelier] = await Promise.all([read("app/page.tsx"), read("app/AtelierView.tsx")]);
  assert.match(page, /#atelier/);
  assert.match(page, /L’Atelier/);
  assert.match(atelier, /atelier-data\.json/);
  assert.match(atelier, /loadHandbookData/);
  assert.match(atelier, /scaleIngredientText/);
  assert.match(atelier, /atGantt/);
  assert.match(atelier, /ovenConflict/);
  assert.match(atelier, /initialSelection\?\.port \|\| 2/);
  assert.match(atelier, /Inget protein/);
  assert.match(atelier, /Ingen kolhydrat/);
  assert.match(atelier, /Ingen grönsak/);
  assert.match(atelier, /Ingen sås/);
  assert.equal((atelier.match(/className="atSauceSearch"/g) || []).length, 4, "Alla fyra L’Atelier-kolumner ska ha en sökruta");
});
