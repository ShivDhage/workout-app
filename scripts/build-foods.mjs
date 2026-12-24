// Builds src/data/foods.json: USDA SR Legacy foods per 100 g, as [name, kcal, protein, carbs, fat].
// Source: the public domain USDA rows of the npm package tempo-food-db 1.0.0.
//   npm pack tempo-food-db@1.0.0, unpack it, then: node scripts/build-foods.mjs <package>/data/tempolife-foods.json
import { readFileSync, writeFileSync } from 'node:fs';

const round = (n) => Math.round((n ?? 0) * 10) / 10;
const seen = new Set();
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  .filter((f) => f.source === 'usda_sr_legacy' && f.kcal_per_100g != null)
  .filter((f) => !/babyfood|infant formula|usda commodity|industrial|unprepared|with(out)? salt added in/i.test(f.name))
  .filter((f) => !seen.has(f.name) && seen.add(f.name))
  .map((f) => [f.name, Math.round(f.kcal_per_100g), round(f.protein_g), round(f.carbs_g), round(f.fat_g)])
  .sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]));
writeFileSync('src/data/foods.json', JSON.stringify(rows).replaceAll('],[', '],\n[') + '\n');
console.log(`${rows.length} foods`);
