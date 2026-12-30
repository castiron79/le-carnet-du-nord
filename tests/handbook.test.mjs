import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateTimers } from "../app/step-timers.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("handboksdatan är giltig, synkroniserad och innehåller både Le Savoir-Faire och Les Sauces", async () => {
  const [publicJson, staticJson] = await Promise.all([
    read("public/handbook-data.json"),
    read("static/public/handbook-data.json"),
  ]);
  assert.equal(staticJson, publicJson, "static/public/handbook-data.json måste matcha public/handbook-data.json");

  const data = JSON.parse(publicJson);
  assert.ok(Array.isArray(data.savoir) && data.savoir.length >= 60, "Le Savoir-Faire ska ha minst 60 tekniker och guider");
  assert.ok(Array.isArray(data.sauces) && data.sauces.length >= 90, "Les Sauces ska ha minst 90 såser och guider");

  const idsBySection = { savoir: new Set(), sauces: new Set() };
  let sauceTimerCount = 0;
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
        assert.ok(Array.isArray(entry.recipe.timers), `Saknar timers-lista i ${entry.id}`);
        assert.deepEqual(
          validateTimers({ version: 1, timers: entry.recipe.timers }, entry.recipe.steps.length),
          [],
          `Ogiltiga stegtimers i ${entry.id}`,
        );
        sauceTimerCount += entry.recipe.timers.length;
        assert.ok(entry.storage?.fridge && entry.storage?.freeze && entry.storage?.reheat, `Saknar storage i ${entry.id}`);
        assert.ok(entry.macros && typeof entry.macros.kcal === "number" && entry.macros.kcal >= 10, `Saknar näringsvärde i ${entry.id}`);
        for (const macroKey of ["protein", "carbs", "fat", "fiber"]) {
          assert.equal(typeof entry.macros[macroKey], "number", `Saknar makro ${macroKey} i ${entry.id}`);
        }
        assert.ok(Array.isArray(entry.allergens), `Saknar allergenlista i ${entry.id}`);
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
  assert.ok(sauceTimerCount >= 180, "Les Sauces ska ha granskade stegtimers");

  const poach = data.savoir.find((e) => e.id === "pochera-sjuda-koka");
  assert.ok(poach && !poach.points.join(" ").toLowerCase().includes("ättika"), "Generell pochering får inte ange äggspecifik ättika som universell regel");

  const categories = new Set(data.savoir.map((e) => e.category));
  assert.equal(categories.size, 7, "Le Savoir-Faire ska ha exakt 7 konsekventa kategorier");
  assert.ok(!categories.has("Kökets fysik & felsökning"), "Ensam specialkategori ska inte finnas kvar");

  for (const requiredSavoir of [
    "bryna-steka-sautera",
    "langkok-och-grytor",
    "confit",
    "glasera-gronsaker",
    "farska-orter",
    "rotfrukter-koka-rosta",
    "termometrar-i-koket",
    "sil-och-chinoise",
    "marang-tre-metoder",
    "temperera-choklad",
    "smaksatta-oljor",
    "husrokning",
    "potatisguide",
    "matt-ugn-omvandlingar",
  ]) {
    assert.ok(idsBySection.savoir.has(requiredSavoir), `Saknar omstrukturerad guide: ${requiredSavoir}`);
  }

  const measureEntry = data.savoir.find((e) => e.id === "matt-ugn-omvandlingar");
  assert.ok(Array.isArray(measureEntry?.tables) && measureEntry.tables.length >= 4, "Mått, ugn & omvandlingar ska ha strukturerade tabeller");
  for (const tbl of measureEntry.tables) {
    assert.ok(tbl.title && Array.isArray(tbl.columns) && tbl.columns.length >= 2);
    assert.ok(Array.isArray(tbl.rows) && tbl.rows.length >= 3);
    for (const row of tbl.rows) {
      assert.equal(row.length, tbl.columns.length, `Tabellrad matchar inte kolumnantal i ${tbl.title}`);
    }
  }

  const vinaigretteGuide = data.savoir.find((e) => e.id === "vinagretter-och-dressingar");
  assert.equal(vinaigretteGuide?.category, "Kökets fysik & Smaksättning", "Vinägretter & salladsdressingar ska ligga under Kökets fysik & Smaksättning");
  assert.ok(Array.isArray(vinaigretteGuide?.tables) && vinaigretteGuide.tables.length >= 2, "Vinägretter & salladsdressingar ska ha byggtabeller");
  for (const tbl of vinaigretteGuide.tables) {
    assert.ok(tbl.title && Array.isArray(tbl.columns) && tbl.columns.length >= 4);
    assert.ok(Array.isArray(tbl.rows) && tbl.rows.length >= 4);
    for (const row of tbl.rows) {
      assert.equal(row.length, tbl.columns.length, `Tabellrad matchar inte kolumnantal i ${tbl.title}`);
    }
  }

  for (const [id, expectedCat, minTables] of [
    ["substitutguiden", "Guider, Tabeller & Köksakuten", 0],
    ["styckningsguiden-la-boucherie", "Råvaruhantering & Bakning", 4],
    ["kryddskapet-och-kryddblandningar", "Kökets fysik & Smaksättning", 2],
    ["ostbrickan-le-plateau-de-fromages", "Smakkompassen & Dryck", 2],
    ["velveting-morning", "Kökets fysik & Smaksättning", 1],
    ["wokning-och-wok-hei", "Tillagningsmetoder", 1],
  ]) {
    const g = data.savoir.find((e) => e.id === id);
    assert.ok(g, `Saknar ny guide: ${id}`);
    assert.equal(g.category, expectedCat, `${id} ska ligga i ${expectedCat}`);
    if (minTables > 0) {
      assert.ok(Array.isArray(g.tables) && g.tables.length >= minTables, `${id} ska ha minst ${minTables} tabeller`);
      for (const tbl of g.tables) {
        assert.ok(tbl.title && Array.isArray(tbl.columns) && tbl.columns.length >= 3);
        assert.ok(Array.isArray(tbl.rows) && tbl.rows.length >= 4);
        for (const row of tbl.rows) {
          assert.equal(row.length, tbl.columns.length, `Tabellrad matchar inte kolumnantal i ${tbl.title}`);
        }
      }
    }
  }
  const boucherie = data.savoir.find((e) => e.id === "styckningsguiden-la-boucherie");
  assert.ok(boucherie?.illustrations?.some((p) => p.file === "handbook-illustrations/cut-against-grain.webp"), "Styckningsguiden ska ha gravyrillustration för att skära mot fibrerna");
  assert.match(boucherie?.maison || "", /15–20 minuter/, "Styckningsguiden ska inkludera tipset om kort infrysning före tunnskivning");

  const maillard = data.savoir.find((e) => e.id === "maillard-och-vila");
  assert.ok(maillard?.illustrations?.every((p) => !p.file.includes("pan-crowd")), "Maillard & vila ska inte duplicera stekpanns-bilderna");

  const atelier = JSON.parse(await read("public/atelier-data.json"));
  for (const key of ["proteins", "carbs", "vegetables"]) {
    for (const part of atelier[key]) {
      for (const sid of part.savoirIds || []) {
        assert.ok(idsBySection.savoir.has(sid), `Atelier ${key}/${part.id} pekar på okänt savoirId: ${sid}`);
      }
    }
  }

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
    "vit-kebabsas",
    "rod-kebabsas",
    "kryddsmor-cafe-de-paris",
    "vitlokssmor",
    "aggsas",
    "hovmastarsas",
    "kall-dillsas",
    "raita-myntayoghurt",
    "guacamole",
    "pico-de-gallo",
    "lingonsky",
    "enbarssas",
    "misosmor",
    "miso-glaze",
    "balsamicoglaze",
  ]) {
    assert.ok(sauceIds.has(required), `Saknar begärd sås: ${required}`);
  }

  for (const movedToSavoir of [
    "radda-skuren-sas",
    "nodsaser-tva-minuter",
    "fond-och-buljong",
    "buljongtarning-vs-kalvfond",
    "aglio-olio-cacio-pepe",
  ]) {
    assert.ok(idsBySection.savoir.has(movedToSavoir), `Flyttad guide saknas i Le Savoir-Faire: ${movedToSavoir}`);
    assert.ok(!sauceIds.has(movedToSavoir), `Icke-sås ska inte ligga kvar i Les Sauces: ${movedToSavoir}`);
  }

  const seenSauceCats = new Set();
  let prevSauceCat = null;
  for (const s of data.sauces) {
    if (s.category !== prevSauceCat) {
      assert.ok(!seenSauceCats.has(s.category), `Såskategori är utspridd i listan: ${s.category}`);
      seenSauceCats.add(s.category);
      prevSauceCat = s.category;
    }
    assert.ok(s.rescue, `Sås saknar räddningstips (rescue): ${s.id}`);
    for (const ing of s.recipe.ingredients) {
      if (/smör/i.test(ing) && !/smörgås|mandelsmör|jordnötssmör|messmör|brynt smör|kryddsmör|smörstekta/i.test(ing)) {
        assert.doesNotMatch(ing, /\bmsk\b/i, `Smör ska anges i gram i ${s.id}: ${ing}`);
      }
      assert.doesNotMatch(ing, /(?:^|\s)0,\d+\s+(?:ägg|äggul)/i, `Inga bråkdelar av ägg i grundrecept för ${s.id}: ${ing}`);
    }
  }
  assert.equal(seenSauceCats.size, 8, "Les Sauces ska ha exakt 8 sammanhängande kategorier");

  const svampsas = data.sauces.find((s) => s.id === "svampsas");
  assert.ok(!svampsas?.illustrations?.length, "Svampsås ska inte ha den malplacerade kött/svamp-bilden");

  const motherSauces = data.sauces.filter((s) => s.category === "Franska grundsåser (Sauces Mères)");
  assert.deepEqual(
    motherSauces.map((s) => s.id),
    ["bechamel", "veloute", "sauce-tomate", "espagnole-demi-glace", "hollandaise"],
    "Franska grundsåser (Sauces Mères) ska innehålla exakt Escoffiers fem grundsåser",
  );
  for (const ms of motherSauces) {
    assert.match(ms.intro, /Escoffiers fem franska grundsåser/i, `${ms.id} ska nämna Escoffiers fem franska grundsåser`);
  }
  const gastrique = data.sauces.find((s) => s.id === "gastrique");
  assert.equal(gastrique?.category, "Skysåser, Vin & Peppar", "Gastrique ska ligga under Skysåser, Vin & Peppar");

  const choron = data.sauces.find((s) => s.id === "sauce-choron");
  const bearnaise = data.sauces.find((s) => s.id === "bearnaise");
  assert.equal(choron?.recipe?.steps?.[1], bearnaise?.recipe?.steps?.[1], "Sauce Choron ska ha samma reduktionssteg som Sauce Béarnaise");
  assert.equal(choron?.recipe?.steps?.[2], bearnaise?.recipe?.steps?.[2], "Sauce Choron ska ha samma stavmixer-förberedelse som Sauce Béarnaise");
  const mousseline = data.sauces.find((s) => s.id === "sauce-mousseline");
  const hollandaise = data.sauces.find((s) => s.id === "hollandaise");
  assert.equal(mousseline?.recipe?.steps?.[2], hollandaise?.recipe?.steps?.[1], "Sauce Mousseline ska matcha Hollandaises mixersteg");
  for (const s of data.sauces) {
    assert.doesNotMatch(s.recipe.steps.join(" "), /30 g \(2 msk\) smör/, `Gammalt 4-portionsmått kvar i stegtext för ${s.id}`);
    assert.ok(s.kicker.startsWith("SÅS · "), `Såskicker ska börja med "SÅS · ": ${s.id} (${s.kicker})`);
  }

  assert.doesNotMatch(data.meta.sauces[3], /2-minutersräddningar/i, "Les Sauces-ingressen ska inte längre hänvisa till flyttade 2-minutersräddningar");

  const fullText = JSON.stringify({ savoir: data.savoir, sauces: data.sauces });
  assert.doesNotMatch(fullText, /\bcitronjuice\b/i, "Använd citronsaft konsekvent (Variant A)");
  assert.doesNotMatch(fullText, /\blimejuice\b/i, "Använd limesaft konsekvent (Variant A)");
  assert.doesNotMatch(fullText, /\bkajennpeppar\b/i, "Använd cayennepeppar konsekvent (Variant A)");
  assert.doesNotMatch(fullText, /\bnymal[dt]\b/i, "Använd nymalen konsekvent (Variant A)");
  assert.doesNotMatch(fullText, /\bworcestersås\b/i, "Använd worcestershiresås konsekvent (Variant A)");
  assert.doesNotMatch(fullText, /[½¼¾]/, "Använd decimaltal (0,5 / 0,25 / 0,75) istället för ½/¼/¾");
  assert.doesNotMatch(
    fullText,
    /\b\d+(?:[.,–-]\d+)?\s*(?:msk|tsk|dl)\s+(?:kallt\s+|rumsvarmt\s+|smält\s+|osaltat\s+)?smör\b/i,
    "Smör ska anges i gram även i brödtext",
  );
});

test("lazy search stöder accenter, alternativa stavningar, stavfel och ordgräns vid avslutande mellanslag", async () => {
  const { matchesSearchQuery, matchesCrossLinkKeyword } = await import("../app/search-utils.mjs");
  const data = JSON.parse(await read("public/handbook-data.json"));

  const searchSauces = (q) =>
    data.sauces
      .filter((i) => {
        const hay = `${i.title} ${i.subtitle} ${i.kicker} ${i.category} ${i.intro} ${i.points.join(" ")} ${i.maison} ${i.restaurant} ${i.watchout} ${i.rescue || ""} ${i.meta.pair} ${(i.recipe?.ingredients || []).join(" ")}`;
        return matchesSearchQuery(hay, q);
      })
      .map((s) => s.id);

  // Trailing space locks to whole word
  const redNoSpace = searchSauces("Rödvin");
  const redWithSpace = searchSauces("Rödvin ");
  assert.ok(redNoSpace.includes("tzatziki"), "Utan mellanslag matchar Rödvin även rödvinsvinäger");
  assert.ok(!redWithSpace.includes("tzatziki"), "Med avslutande mellanslag ska 'Rödvin ' inte matcha rödvinsvinäger");
  assert.ok(redWithSpace.includes("rodvinssas") && redWithSpace.includes("beurre-rouge"), "'Rödvin ' ska fortfarande matcha riktiga rödvinssåser");

  assert.ok(searchSauces("tartar").includes("tartarsas"), "'tartar' utan mellanslag ska matcha tartarsås");
  assert.ok(!searchSauces("tartar ").includes("tartarsas"), "'tartar ' med mellanslag ska inte matcha tartarsås");

  // Accent-insensitive & spelling variants & 1-typo lazy search
  assert.ok(searchSauces("bearnaise").includes("bearnaise"));
  assert.ok(searchSauces("bernaise").includes("bearnaise"));
  assert.ok(searchSauces("bechamel").includes("bechamel"));
  assert.ok(searchSauces("veloute").includes("veloute"));
  assert.ok(searchSauces("creme").includes("creme-anglaise"));
  assert.ok(searchSauces("kajenn").includes("hollandaise"));
  assert.ok(searchSauces("vinaigrette").includes("fransk-vinagrett"));
  assert.ok(searchSauces("majonäs").includes("majonnas"));
  assert.ok(searchSauces("tsatsiki").includes("tzatziki"));
  assert.ok(searchSauces("gorgonsola").includes("gorgonzolasas"));
  assert.ok(searchSauces("holandais").includes("hollandaise"));
  assert.ok(searchSauces("worcestersås").includes("bbq-sas-glaze"));
  assert.ok(searchSauces("citronjuice").includes("hollandaise"));
  assert.ok(searchSauces("yuzu-kosho").includes("yuzu-kosho-emulsion"));

  // Cross-links respect trailing space word boundaries
  assert.equal(matchesCrossLinkKeyword("Blanda med rödvinsvinäger och olja", "vin "), false);
  assert.equal(matchesCrossLinkKeyword("Häll på 1 dl torrt vitt vin och reducera", "vin "), true);
  assert.equal(matchesCrossLinkKeyword("Servera fiskpinnar med tartarsås", "tartar "), false);
  assert.equal(matchesCrossLinkKeyword("Skär fin råbiff till klassisk tartar", "tartar "), true);
});

test("appen och HA-paketet har navigering, drawer, omedelbar skrollåterställning och hash-stöd för Le Savoir-Faire och Les Sauces", async () => {
  const [page, handbook, atelier, globalsCss] = await Promise.all([
    read("app/page.tsx"),
    read("app/HandbookView.tsx"),
    read("app/AtelierView.tsx"),
    read("app/globals.css"),
  ]);
  assert.match(page, /#savoir-faire/);
  assert.match(page, /#sauces/);
  assert.match(page, /HandbookDrawer/);
  assert.match(page, /Le Savoir-Faire/);
  assert.match(page, /Les Sauces/);
  assert.match(page, /useLayoutEffect/);
  assert.match(page, /scrollRestoration/);
  assert.match(page, /favoriteRecipes=useMemo\(\(\)=>filtered\.filter/);
  assert.equal((page.match(/className="searchClearBtn"/g) || []).length, 2, "Startsidan och Alla recept ska ha rensa-knapp i sökrutan");
  assert.equal((page.match(/className="selectClearBtn"/g) || []).length, 7, "Startsidans två och Alla recepts fem filterrutor ska ha rensa-knapp");
  assert.equal((handbook.match(/className="searchClearBtn"/g) || []).length, 2, "Handbokssökningen och Substitutguiden ska ha rensa-knapp");
  assert.equal((atelier.match(/className="searchClearBtn"/g) || []).length, 4, "Alla fyra L’Atelier-sökrutor ska ha rensa-knapp");
  assert.match(handbook, /À la maison/);
  assert.match(handbook, /Au restaurant/);
  assert.match(handbook, /handbook-data\.json/);
  assert.match(handbook, /OvenMeasureTool/);
  assert.match(handbook, /convertMeasure/);
  assert.match(handbook, /useState\("1"\)/);
  assert.match(handbook, /CoreTempTool/);
  assert.match(handbook, /SubstitutionTool/);
  assert.match(handbook, /hbTables/);
  assert.match(handbook, /useLayoutEffect/);
  assert.match(handbook, /behavior:\s*"instant"/);
  assert.match(handbook, /matchesSearchQuery/);
  assert.doesNotMatch(globalsCss, /html\{[^}]*scroll-behavior:smooth/);
});
