import test from "node:test";
import assert from "node:assert/strict";
import { computeArchiveFacets, computeHomeFacets } from "../app/recipe-filters.mjs";

const sampleRecipes = [
  { id: "french-toast", title: "French toast", protein: "Ägg", carb: "Bröd", occasion: "Brunch", tags: ["Snabbt", "Vegetariskt", "Brioche"], mins: 22 },
  { id: "alggryta", title: "Älggryta", protein: "Vilt", carb: "Potatis", occasion: "Middag", tags: ["Nordiskt", "Gryta", "Långkok"], mins: 160 },
  { id: "scones", title: "Scones", protein: "Övrigt", carb: "Bröd", occasion: "Fika", tags: ["Brittiskt", "Bakning", "Snabbt"], mins: 22 },
  { id: "lax", title: "Ångad lax", protein: "Fisk", carb: "Potatis", occasion: "Middag", tags: ["Franskt", "Nordiskt", "Vardagsmat"], mins: 35 },
];

const helpers = {
  matchesQuery: (r, q) => r.title.toLowerCase().includes(q.trim().toLowerCase()),
  getMinutes: (r) => r.mins,
};

test("selecting an occasion narrows all other archive filter lists while keeping occasion switchable", () => {
  const result = computeArchiveFacets(
    sampleRecipes,
    { query: "", protein: "Alla", carb: "Alla", tag: "Alla", occasion: "Brunch", maxTime: "Alla", favoritesOnly: false, favorites: {} },
    helpers,
  );
  assert.deepEqual(result.matched.map(r => r.id), ["french-toast"]);
  assert.deepEqual(result.proteins, ["Alla", "Ägg"]);
  assert.deepEqual(result.carbs, ["Alla", "Bröd"]);
  assert.deepEqual(result.tags, ["Alla", "Brioche", "Snabbt", "Vegetariskt"]);
  assert.deepEqual(result.occasions, ["Alla", "Brunch", "Fika", "Middag"]);
  assert.deepEqual(result.timeOptions, ["Alla", "30", "60"]);
});

test("time options hide 30/60 when remaining recipes take longer than 60 minutes", () => {
  const result = computeArchiveFacets(
    sampleRecipes,
    { query: "", protein: "Vilt", carb: "Alla", tag: "Alla", occasion: "Alla", maxTime: "Alla", favoritesOnly: false, favorites: {} },
    helpers,
  );
  assert.deepEqual(result.matched.map(r => r.id), ["alggryta"]);
  assert.deepEqual(result.timeOptions, ["Alla"]);
});

test("selected filter value stays visible if search query narrows to zero matches", () => {
  const result = computeArchiveFacets(
    sampleRecipes,
    { query: "scones", protein: "Vilt", carb: "Alla", tag: "Alla", occasion: "Alla", maxTime: "30", favoritesOnly: false, favorites: {} },
    helpers,
  );
  assert.equal(result.matched.length, 0);
  assert.ok(result.proteins.includes("Vilt"));
  assert.ok(result.timeOptions.includes("30"));
});

test("home facets cross-filter protein and carb options", () => {
  const result = computeHomeFacets(
    sampleRecipes,
    { query: "", protein: "Alla", carb: "Bröd" },
    helpers,
  );
  assert.deepEqual(result.matched.map(r => r.id), ["french-toast", "scones"]);
  assert.deepEqual(result.proteins, ["Alla", "Ägg", "Övrigt"]);
  assert.deepEqual(result.carbs, ["Alla", "Bröd", "Potatis"]);
});
