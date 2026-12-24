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

test('validator v19 accepts brunch meal_type and warns on tag issues', () => {
  const recipe = makeBaseRecipe({ mealType: 'brunch' })
    .replace('tags: [test]', 'tags: [brunch, vegetarisk, utan ugn, Julia Child]');
  const result = runValidator(recipe, {
    version: 1,
    quantities: [
      { id: 'smor', amount: 30, unit: 'g', name: 'smör' },
      { id: 'timjan', amount: 2, unit: { one: 'kvist', other: 'kvistar' }, name: 'färsk timjan' },
    ],
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /dubblerar redan befintlig filtergrupp/);
  assert.match(result.stderr, /Använd taggen "vegetariskt" istället för "vegetarisk"/);
  assert.match(result.stderr, /Undvik negerande taggar som "utan ugn"/);
  assert.match(result.stderr, /bör skrivas med enbart gemener/);
});

test('validator v19 rejects low-res Hero WebP under 900x600 and warns under 1200x800', () => {
  function makeVp8xWebp(width, height) {
    const buf = Buffer.alloc(30);
    buf.write('RIFF', 0, 'ascii');
    buf.writeUInt32LE(22, 4);
    buf.write('WEBPVP8X', 8, 'ascii');
    buf.writeUInt32LE(10, 16);
    const w = width - 1;
    const h = height - 1;
    buf[24] = w & 0xff; buf[25] = (w >> 8) & 0xff; buf[26] = (w >> 16) & 0xff;
    buf[27] = h & 0xff; buf[28] = (h >> 8) & 0xff; buf[29] = (h >> 16) & 0xff;
    return buf;
  }
  function runWithHero(width, height) {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-hero-'));
    const dir = path.join(tempRoot, 'test-recept');
    fs.mkdirSync(dir);
    try {
      fs.writeFileSync(path.join(dir, 'recipe.md'), makeBaseRecipe());
      fs.writeFileSync(path.join(dir, 'hero.webp'), makeVp8xWebp(width, height));
      fs.writeFileSync(path.join(dir, 'timers.json'), JSON.stringify({ version: 1, timers: [] }));
      fs.writeFileSync(path.join(dir, 'quantities.json'), JSON.stringify({
        version: 1,
        quantities: [
          { id: 'smor', amount: 30, unit: 'g', name: 'smör' },
          { id: 'timjan', amount: 2, unit: { one: 'kvist', other: 'kvistar' }, name: 'färsk timjan' },
        ],
      }));
      return spawnSync(process.execPath, [validatorScript, dir], { encoding: 'utf8', timeout: 5000 });
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }
  const tooSmall = runWithHero(640, 427);
  assert.notEqual(tooSmall.status, 0);
  assert.match(tooSmall.stderr, /för låg upplösning \(640×427 px\)/);

  const borderline = runWithHero(1024, 683);
  assert.equal(borderline.status, 0, borderline.stderr);
  assert.match(borderline.stderr, /låg upplösning \(1024×683 px\)/);

  const good = runWithHero(1536, 1024);
  assert.equal(good.status, 0, good.stderr);
  assert.doesNotMatch(good.stderr, /upplösning/);
});

