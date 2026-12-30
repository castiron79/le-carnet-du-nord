import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateTimers } from "../app/step-timers.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("Les Soupes-datan är giltig, synkroniserad och följer Le Carnets redaktionella regler", async () => {
  const [publicJson, staticJson, handbookJson] = await Promise.all([
    read("public/soups-data.json"),
    read("static/public/soups-data.json"),
    read("public/handbook-data.json"),
  ]);
  assert.equal(staticJson, publicJson, "static/public/soups-data.json måste matcha public/soups-data.json");

  const data = JSON.parse(publicJson);
  const handbook = JSON.parse(handbookJson);
  const handbookIds = new Set([...handbook.savoir.map((e) => e.id), ...handbook.sauces.map((e) => e.id)]);

  assert.ok(data.meta?.titlePrefix && data.meta?.titleAccent === "Soupes");
  assert.ok(Array.isArray(data.soups) && data.soups.length >= 30, "Les Soupes ska innehålla minst 30 standardsoppor");

  const ids = new Set();
  const seenCats = new Set();
  let prevCat = null;
  let imageCount = 0;
  let timerCount = 0;

  for (const s of data.soups) {
    assert.ok(s.id && !ids.has(s.id), `Unikt sopp-ID krävs: ${s.id}`);
    assert.ok(!handbookIds.has(s.id), `Sopp-ID får inte krocka med handboks-ID: ${s.id}`);
    ids.add(s.id);

    if (s.category !== prevCat) {
      assert.ok(!seenCats.has(s.category), `Soppkategori är utspridd i listan: ${s.category}`);
      seenCats.add(s.category);
      prevCat = s.category;
    }

    assert.ok(s.kicker.startsWith("SOPPA · "), `Soppkicker ska börja med "SOPPA · ": ${s.id}`);
    assert.ok(s.title && s.frenchTitle && s.subtitle && s.intro);
    assert.ok(["Krämig", "Klar", "Matig", "Kall"].includes(s.style), `Ogiltig stil i ${s.id}: ${s.style}`);
    assert.equal(s.recipe?.yield, "2 portioner", `Grundreceptet ska vara 2 portioner i ${s.id}`);
    assert.ok(s.recipe?.time && s.recipe?.activeTime);
    assert.ok(Array.isArray(s.recipe.ingredients) && s.recipe.ingredients.length >= 5);
    assert.ok(Array.isArray(s.recipe.steps) && s.recipe.steps.length >= 4);
    assert.ok(Array.isArray(s.recipe.timers), `Soppa saknar timers-lista i ${s.id}`);
    assert.deepEqual(
      validateTimers({ version: 1, timers: s.recipe.timers }, s.recipe.steps.length),
      [],
      `Ogiltiga stegtimers i ${s.id}`,
    );
    timerCount += s.recipe.timers.length;
    assert.ok(Array.isArray(s.variants) && s.variants.length >= 3, `Minst 3 varianter krävs i ${s.id}`);
    for (const v of s.variants) {
      assert.ok(v.title && v.tag && v.summary && v.how, `Ofullständig variant i ${s.id}`);
    }
    assert.ok(s.macros && s.macros.kcal > 50 && s.macros.kcal < 900);
    for (const k of ["kcal", "protein", "carbs", "fat", "fiber"]) {
      assert.equal(typeof s.macros[k], "number", `Saknar makro ${k} i ${s.id}`);
    }
    assert.ok(Array.isArray(s.allergens), `Allergener ska vara en lista i ${s.id}`);
    assert.ok(Array.isArray(s.servingTips) && s.servingTips.length >= 2);
    assert.ok(s.storage?.fridge && s.storage?.freeze && s.storage?.reheat);
    assert.ok(Array.isArray(s.points) && s.points.length >= 2);
    assert.ok(s.maison && s.restaurant && s.watchout && s.rescue);
    assert.ok(s.meta?.temp && s.meta?.tool && s.meta?.pair);

    for (const ing of s.recipe.ingredients) {
      if (/smör/i.test(ing) && !/smörgås|mandelsmör|jordnötssmör|messmör|kryddsmör|smörstekta|salviasmör|myntasmör|skaldjurssmör/i.test(ing)) {
        assert.doesNotMatch(ing, /\b(?:msk|tsk|dl)\s+(?:kallt\s+|rumsvarmt\s+|smält\s+|osaltat\s+|saltat\s+|brynt\s+)?smör\b/i, `Smör i volymmått i ${s.id}: ${ing}`);
      }
      assert.doesNotMatch(ing, /(?:^|\s)0,\d+\s+(?:ägg|äggul)/i, `Bråkdel av ägg i ${s.id}: ${ing}`);
    }

    if (s.image) {
      imageCount += 1;
      assert.equal(s.image, `soup-images/${s.id}.webp`, `Bildsökväg ska matcha soup-images/${s.id}.webp`);
      const [pubBytes, staticBytes] = await Promise.all([
        readFile(new URL(`public/${s.image}`, root)),
        readFile(new URL(`static/public/${s.image}`, root)),
      ]);
      assert.equal(pubBytes.subarray(0, 4).toString("ascii"), "RIFF");
      assert.equal(pubBytes.subarray(8, 12).toString("ascii"), "WEBP");
      assert.ok(pubBytes.equals(staticBytes), `Soppbild ej synkad: ${s.image}`);
      assert.ok(pubBytes.length < 300_000, `Soppbild över 300 KB: ${s.image}`);
    }
  }

  assert.equal(seenCats.size, 4, "Les Soupes ska ha 4 sammanhängande kategorier");
  assert.equal(imageCount, data.soups.length, "Varje soppa ska ha en Hero-bild");
  assert.ok(timerCount >= 100, "Les Soupes ska ha granskade stegtimers");

  const fishSoups = data.soups.filter((s) => s.category === "Fisk & skaldjur");
  assert.ok(fishSoups.length >= 7, "Fisk & skaldjur ska innehålla minst 7 soppor");
  assert.ok(fishSoups.some((s) => s.style === "Klar" && /torsk/i.test(s.title)), "Saknar klar torsksoppa");
  assert.ok(fishSoups.some((s) => s.style === "Klar" && /lax/i.test(s.title)), "Saknar klar laxsoppa");
  assert.ok(fishSoups.some((s) => s.style === "Krämig" && /crème fraîche/i.test(s.title)), "Saknar krämig fisksoppa med crème fraîche");

  assert.doesNotMatch(publicJson, /\bcitronjuice\b/i, "Använd citronsaft konsekvent (Variant A)");
  assert.doesNotMatch(publicJson, /\blimejuice\b/i, "Använd limesaft konsekvent (Variant A)");
  assert.doesNotMatch(publicJson, /\bkajennpeppar\b/i, "Använd cayennepeppar konsekvent (Variant A)");
  assert.doesNotMatch(publicJson, /\bnymal[dt]\b/i, "Använd nymalen konsekvent (Variant A)");
  assert.doesNotMatch(publicJson, /\bworcestersås\b/i, "Använd worcestershiresås konsekvent (Variant A)");
  assert.doesNotMatch(publicJson, /[½¼¾]/, "Använd svenska decimaltal istället för ½/¼/¾");
  assert.doesNotMatch(
    publicJson,
    /\b\d+(?:[.,–-]\d+)?\s*(?:msk|tsk|dl)\s+(?:kallt\s+|rumsvarmt\s+|smält\s+|osaltat\s+|brynt\s+)?smör\b/i,
    "Smör ska anges i gram även i brödtext",
  );
});

test("Les Soupes, Les Sauces och Alla recept delar enhetliga lägen: Lista, Kort och Breda kort", async () => {
  const [page, soupsView, handbookView, server, configYaml, svYaml] = await Promise.all([
    read("app/page.tsx"),
    read("app/SoupsView.tsx"),
    read("app/HandbookView.tsx"),
    read("home-assistant-addon/rootfs/app/server.py"),
    read("home-assistant-addon/config.yaml"),
    read("home-assistant-addon/translations/sv.yaml"),
  ]);
  assert.match(page, />Les Soupes<\/button>/);
  assert.match(page, /hash==="#soupes"\|\|hash\.startsWith\("#soupes="\)/);
  assert.match(page, /<SoupsView /);
  for (const [label, src] of [["Alla recept", page], ["Les Soupes", soupsView], ["Les Sauces", handbookView]]) {
    assert.match(src, /☰ Lista/, `${label} saknar Lista-knapp`);
    assert.match(src, /▦ Kort/, `${label} saknar Kort-knapp`);
    assert.match(src, /▭ Breda kort/, `${label} saknar Breda kort-knapp`);
    assert.match(src, /archiveCardGrid wideCards/, `${label} saknar breda kort-grid`);
  }
  assert.match(soupsView, /useState<"list" \| "grid" \| "wide">\([\s\S]*?return "grid"/);
  assert.match(handbookView, /useState<"list" \| "grid" \| "wide">\([\s\S]*?return "grid"/);
  assert.doesNotMatch(soupsView, /hbTimerBtn|startSoupTimer/, "Les Soupes ska inte ha någon totaltidstimer ovanför ingredienslistan");
  assert.match(soupsView, /<StepTimer[\s\S]*recipeId=\{`soup-\$\{entry\.id\}`\}/, "Les Soupes ska visa stegtimers i steglistan");
  assert.doesNotMatch(handbookView, /hbTimerBtn|startSauceTimer/, "Les Sauces ska inte ha någon totaltidstimer ovanför ingredienslistan");
  assert.match(handbookView, /<StepTimer[\s\S]*recipeId=\{`sauce-\$\{entry\.id\}`\}/, "Les Sauces ska visa stegtimers i steglistan");
  assert.match(configYaml, /default_servings:\s*2/);
  assert.match(configYaml, /default_servings:\s*list\(2\|4\)\?/);
  assert.match(svYaml, /default_servings:/);
  assert.match(page, /defaultServings/);
  assert.match(soupsView, /defaultServings/);
  assert.match(handbookView, /defaultServings/);
  assert.match(soupsView, /fetch\(withAppVersion\("soups-data\.json"\),\s*\{\s*cache:\s*"no-store"\s*\}\)/);
  assert.match(soupsView, /RecipeHandbookLinks/);
  assert.match(server, /path\.startswith\("\/soup-images\/"\)/);
  assert.match(server, /path\.startswith\("\/sauce-images\/"\)/);
  assert.match(server, /"defaultServings":\s*default_servings\(\)/);
});
