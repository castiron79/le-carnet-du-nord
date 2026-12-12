import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("atelier-data.json är giltig, synkroniserad och innehåller proteiner, kolhydrater och grönsaker", async () => {
  const [pub, stat] = await Promise.all([
    read("public/atelier-data.json"),
    read("static/public/atelier-data.json"),
  ]);
  assert.equal(stat, pub, "static/public/atelier-data.json måste matcha public/atelier-data.json");

  const data = JSON.parse(pub);
  assert.ok(Array.isArray(data.proteins) && data.proteins.length >= 20);
  assert.ok(Array.isArray(data.carbs) && data.carbs.length >= 16);
  assert.ok(Array.isArray(data.vegetables) && data.vegetables.length >= 14);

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
    }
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
