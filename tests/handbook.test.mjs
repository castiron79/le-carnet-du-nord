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
  assert.ok(Array.isArray(data.savoir) && data.savoir.length >= 50, "Le Savoir-Faire ska ha minst 50 tekniker och guider");
  assert.ok(Array.isArray(data.sauces) && data.sauces.length >= 70, "Les Sauces ska ha minst 70 såser och guider");

  for (const section of ["savoir", "sauces"]) {
    const ids = new Set();
    for (const entry of data[section]) {
      assert.ok(entry.id && !ids.has(entry.id), `Unikt id krävs i ${section}: ${entry.id}`);
      ids.add(entry.id);
      assert.ok(entry.category && entry.kicker && entry.title && entry.subtitle && entry.intro);
      assert.ok(Array.isArray(entry.points) && entry.points.length >= 2);
      assert.ok(entry.maison && entry.restaurant && entry.watchout);
      assert.ok(entry.meta?.temp && entry.meta?.tool && entry.meta?.pair);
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

  const sauceIds = new Set(data.sauces.map((item) => item.id));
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
    "radda-skuren-sas",
  ]) {
    assert.ok(sauceIds.has(required), `Saknar begärd sås/guide: ${required}`);
  }
});

test("appen och HA-paketet har navigering och hash-stöd för Le Savoir-Faire och Les Sauces", async () => {
  const [page, handbook] = await Promise.all([
    read("app/page.tsx"),
    read("app/HandbookView.tsx"),
  ]);
  assert.match(page, /#savoir-faire/);
  assert.match(page, /#sauces/);
  assert.match(page, /Le Savoir-Faire/);
  assert.match(page, /Les Sauces/);
  assert.match(handbook, /À la maison/);
  assert.match(handbook, /Au restaurant/);
  assert.match(handbook, /handbook-data\.json/);
});
