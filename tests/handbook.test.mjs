import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("handboksdatan är giltig, synkroniserad och innehåller både Le Savoir-Faire och Les Sauces", async () => {
  const [publicJson, staticJson] = await Promise.all([
    read("public/handbook-data.json"),
    read("static/public/handbook-data.json"),
  ]);
  assert.equal(staticJson, publicJson, "static/public/handbook-data.json måste matcha public/handbook-data.json");

  const data = JSON.parse(publicJson);
  assert.ok(Array.isArray(data.savoir) && data.savoir.length >= 55, "Le Savoir-Faire ska ha minst 55 tekniker och guider");
  assert.ok(Array.isArray(data.sauces) && data.sauces.length >= 90, "Les Sauces ska ha minst 90 såser och guider");

  const idsBySection = { savoir: new Set(), sauces: new Set() };
  for (const section of ["savoir", "sauces"]) {
    const ids = idsBySection[section];
    for (const entry of data[section]) {
      assert.ok(entry.id && !ids.has(entry.id), `Unikt id krävs i ${section}: ${entry.id}`);
      ids.add(entry.id);
      assert.ok(entry.category && entry.kicker && entry.title && entry.subtitle && entry.intro);
      assert.ok(Array.isArray(entry.points) && entry.points.length >= 2);
      assert.ok(entry.maison && entry.restaurant && entry.watchout);
      assert.ok(entry.meta?.temp && entry.meta?.tool && entry.meta?.pair);
      if (section === "sauces") {
        assert.ok(entry.recipe && entry.recipe.yield && entry.recipe.time, `Saknar recept i ${entry.id}`);
        assert.ok(Array.isArray(entry.recipe.ingredients) && entry.recipe.ingredients.length >= 2, `För få ingredienser i ${entry.id}`);
        assert.ok(Array.isArray(entry.recipe.steps) && entry.recipe.steps.length >= 2, `För få steg i ${entry.id}`);
        assert.ok(entry.storage?.fridge && entry.storage?.freeze && entry.storage?.reheat, `Saknar storage i ${entry.id}`);
      }
      if (entry.illustrations) {
        assert.ok(Array.isArray(entry.illustrations) && entry.illustrations.length > 0);
        for (const pic of entry.illustrations) {
          assert.ok(pic.file.startsWith("handbook-illustrations/") && pic.file.endsWith(".webp"));
          assert.ok(pic.alt && pic.caption);
          const [pubBytes, staticBytes] = await Promise.all([
            readFile(new URL(`public/${pic.file}`, root)),
            readFile(new URL(`static/public/${pic.file}`, root)),
          ]);
          assert.equal(pubBytes.subarray(0, 4).toString("ascii"), "RIFF");
          assert.equal(pubBytes.subarray(8, 12).toString("ascii"), "WEBP");
          assert.ok(pubBytes.equals(staticBytes), `Illustration ej synkad: ${pic.file}`);
          assert.ok(pubBytes.length < 300_000, `Illustration över 300 KB: ${pic.file}`);
        }
      }
    }
  }

  const poach = data.savoir.find((e) => e.id === "pochera-sjuda-koka");
  assert.ok(poach && !poach.points.join(" ").toLowerCase().includes("ättika"), "Generell pochering får inte ange äggspecifik ättika som universell regel");

  assert.ok(Array.isArray(data.links) && data.links.length >= 30, "Korslänkar ska finnas i handbook-data.json");
  for (const [kw, sec, id, label] of data.links) {
    assert.ok(kw && label && (sec === "savoir" || sec === "sauces"));
    assert.ok(idsBySection[sec].has(id), `Korslänk pekar på okänt id: ${sec}/${id}`);
  }

  const sauceIds = idsBySection.sauces;
  for (const required of [
    "beurre-blanc",
    "bearnaise",
    "brunsas",
    "hollandaise",
    "bechamel",
    "rodvinssas",
    "toum",
    "vitlokssas",
    "svampsas",
    "murkelsas",
    "gorgonzolasas",
    "creme-anglaise",
    "hummersas-sauce-americaine",
    "kebabsas-rod-och-vit",
    "radda-skuren-sas",
    "kryddsmor-cafe-de-paris",
    "aggsas",
    "raita-myntayoghurt",
    "guacamole-pico-de-gallo",
    "balsamicoglaze",
  ]) {
    assert.ok(sauceIds.has(required), `Saknar begärd sås/guide: ${required}`);
  }
});

test("appen och HA-paketet har navigering, drawer och hash-stöd för Le Savoir-Faire och Les Sauces", async () => {
  const [page, handbook] = await Promise.all([
    read("app/page.tsx"),
    read("app/HandbookView.tsx"),
  ]);
  assert.match(page, /#savoir-faire/);
  assert.match(page, /#sauces/);
  assert.match(page, /HandbookDrawer/);
  assert.match(page, /Le Savoir-Faire/);
  assert.match(page, /Les Sauces/);
  assert.match(handbook, /À la maison/);
  assert.match(handbook, /Au restaurant/);
  assert.match(handbook, /handbook-data\.json/);
  assert.match(handbook, /OvenMeasureTool/);
  assert.match(handbook, /CoreTempTool/);
});
