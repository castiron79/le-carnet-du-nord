import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const validatorScript = fileURLToPath(
  new URL('../skills/create-le-carnet-recipe/scripts/validate-recipe.mjs', import.meta.url),
);
const pixelWebp = fileURLToPath(new URL('./fixtures/recipe-files/pixel.webp', import.meta.url));

function runValidator(recipeMd, quantitiesObj = null, timersObj = { version: 1, timers: [] }) {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-validator-'));
  const dir = path.join(tempRoot, 'test-recept');
  fs.mkdirSync(dir);
  try {
    fs.writeFileSync(path.join(dir, 'recipe.md'), recipeMd);
    fs.copyFileSync(pixelWebp, path.join(dir, 'hero.webp'));
    fs.writeFileSync(path.join(dir, 'timers.json'), JSON.stringify(timersObj));
    if (quantitiesObj) {
      fs.writeFileSync(path.join(dir, 'quantities.json'), JSON.stringify(quantitiesObj));
    }
    return spawnSync(process.execPath, [validatorScript, dir], { encoding: 'utf8', timeout: 5000 });
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

function makeBaseRecipe({
  protein = 'ost och mejeri',
  mealType = 'förrätt',
  ingredientExtra = '',
  trailingSection = '',
} = {}) {
  return `---
schema_version: 1
id: test-recept
slug: test-recept
title: Testrecept
restaurant_title: Recette de test
summary: Ett enkelt testrecept för validatorn.
status: published
published_at: 2026-12-15
updated_at: 2026-12-15
servings: 2
prep_minutes: 10
cook_minutes: 10
total_minutes: 20
protein_group: ${protein}
carb_group: bröd
meal_type: ${mealType}
tags: [test]
allergens: [mjölk]
sommelier: Ett glas kallt vatten.
hero_image: hero.webp
hero_alt: Testbild
nutrition:
  basis: per portion
  kcal: 300
  protein_g: 15
  carbs_g: 30
  fat_g: 13
  fiber_g: 3
  method: Generiska råvaruvärden.
---

# Testrecept

Kort inledning.

## Ingredienser

### Bas

- {{q:smor}}
- {{q:timjan}}
${ingredientExtra}

## Gör så här

1. **Stek.** Smält {{q:smor}} och tillsätt {{q:timjan}}.

## Serveringstips

- Servera direkt.

## Varför det blir så gott

- Enkelt och balanserat.

## Förvaring

Förvara kylt i två dagar.
${trailingSection}`;
}

test('validator v17 accepts valid metadata, gram butter, and inflected unit forms with 0 warnings', () => {
  const result = runValidator(makeBaseRecipe(), {
    version: 1,
    quantities: [
      { id: 'smor', amount: 30, unit: 'g', name: 'smör' },
      { id: 'timjan', amount: 2, unit: { one: 'kvist', other: 'kvistar' }, name: 'färsk timjan' },
    ],
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /0 varningar/);
});

test('validator v17 rejects non-canonical protein_group and meal_type', () => {
  const result = runValidator(makeBaseRecipe({ protein: 'mejeri', mealType: 'varmrätt' }), {
    version: 1,
    quantities: [
      { id: 'smor', amount: 30, unit: 'g', name: 'smör' },
      { id: 'timjan', amount: 2, unit: { one: 'kvist', other: 'kvistar' }, name: 'färsk timjan' },
    ],
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Ogiltig protein_group/);
  assert.match(result.stderr, /Ogiltig meal_type/);
});

test('validator v17 rejects inflectable plural string units like "kvistar" and volume butter', () => {
  const result = runValidator(makeBaseRecipe(), {
    version: 1,
    quantities: [
      { id: 'smor', amount: 2, unit: 'msk', name: 'smör' },
      { id: 'timjan', amount: 2, unit: 'kvistar', name: 'färsk timjan' },
    ],
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Smör ska anges i gram/);
  assert.match(result.stderr, /Böjlig enhet "kvistar"/);
});

test('validator v17 warns on hardcoded ingredient counts, extra Allergener section, and "utan skal" on eggs', () => {
  const result = runValidator(
    makeBaseRecipe({
      ingredientExtra: '- {{q:lok}}, cirka 6 medelstora lökar\n- {{q:agg}}, utan skal',
      trailingSection: '\n## Allergener\n\nInnehåller mjölk.\n',
    }),
    {
      version: 1,
      quantities: [
        { id: 'smor', amount: 30, unit: 'g', name: 'smör' },
        { id: 'timjan', amount: 2, unit: { one: 'kvist', other: 'kvistar' }, name: 'färsk timjan' },
        { id: 'lok', amount: 800, unit: 'g', name: 'gul lök' },
        { id: 'agg', amount: 2, name: { one: 'ägg', other: 'ägg' } },
      ],
    },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /hårdkodat cirkatal/);
  assert.match(result.stderr, /Extra sektion "## Allergener"/);
  assert.match(result.stderr, /utan skal/);
});
