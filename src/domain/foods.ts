// Finds foods in the built-in list and reads meals typed in plain words. Works offline.
import rows from '@/data/foods.json';

import type { Nutrients } from './diary';
import { nameWords as singular } from './import';
import { wordsToDigits } from './voice';

/** Numbers are per 100 g. */
export type BaseFood = Nutrients & { name: string };
/** What one piece, slice or cup weighs, in grams. Only a usual size: people can change the grams. */
type Common = { names: string[]; food: string; piece?: number; slice?: number; cup?: number };

const LIST = rows as [string, number, number, number, number][];
const toFood = ([name, kcal, protein, carbs, fat]: (typeof LIST)[number]): BaseFood => ({
  name,
  kcal,
  protein,
  carbs,
  fat,
});

// Everyday words for the list's formal names. Order matters: the first match with the most words wins.
const c = (names: string, food: string, piece?: number, slice?: number, cup?: number): Common => ({
  names: names.split('|'),
  food,
  piece,
  slice,
  cup,
});
export const COMMON: Common[] = [
  c('egg|boiled egg|hard boiled egg', 'Egg, whole, cooked, hard-boiled', 50, undefined, 136),
  c('fried egg', 'Egg, whole, cooked, fried', 46),
  c('scrambled egg', 'Egg, whole, cooked, scrambled', 61, undefined, 220),
  c('poached egg', 'Egg, whole, cooked, poached', 50),
  c('omelet|omelette', 'Egg, whole, cooked, omelet', 122),
  c('egg white', 'Egg, white, raw, fresh', 33, undefined, 243),
  c('chicken|chicken breast|grilled chicken', 'Chicken, breast, meat only, cooked, roasted', 172, undefined, 140),
  c('chicken thigh', 'Chicken, thigh, meat only, cooked, roasted', 116, undefined, 140),
  c('turkey|turkey breast', 'Turkey, whole, breast, meat only, cooked', undefined, 28, 140),
  c('steak|beef steak|sirloin', 'Beef, top sirloin, steak, cooked, broiled', 225),
  c(
    'ground beef|beef|mince|beef mince',
    'Beef, ground, 90% lean meat / 10% fat, crumbles, cooked',
    undefined,
    undefined,
    140,
  ),
  c('bacon', 'Pork, cured, bacon, cooked, baked', 8, 8),
  c('ham', 'Ham, sliced, regular (approximately 11% fat)', 28, 28),
  c('salmon', 'Fish, salmon, Atlantic, farmed, cooked', 170),
  c('tuna|canned tuna|can of tuna', 'Fish, tuna, light, canned in water, drained solids', 165, undefined, 154),
  c('cod|white fish', 'Fish, cod, Atlantic, cooked, dry heat', 180),
  c('shrimp|prawn', 'Crustaceans, shrimp, cooked', 6, undefined, 145),
  c('tofu', 'HOUSE FOODS Premium Firm Tofu', undefined, 85, 250),
  c('rice|white rice|jasmine rice|cooked rice', 'Rice, white, long-grain, cooked', undefined, undefined, 158),
  c('brown rice', 'Rice, brown, long-grain, cooked', undefined, undefined, 195),
  c('pasta|spaghetti|noodle|macaroni|penne', 'Pasta, cooked, without added salt', undefined, undefined, 140),
  c('quinoa', 'Quinoa, cooked', undefined, undefined, 185),
  c('couscous', 'Couscous, cooked', undefined, undefined, 157),
  c('oat|rolled oat|dry oat', 'Cereals, oats, regular and quick, not fortified, dry', undefined, undefined, 81),
  c('oatmeal|porridge', 'Cereals, oats, regular and quick, cooked with water, without salt', undefined, undefined, 234),
  c('granola', 'Cereals ready-to-eat, granola, homemade', undefined, undefined, 122),
  c('bread|toast|white bread|white toast|sourdough|sourdough toast|sourdough bread', 'Bread, white', 29, 29),
  c('whole wheat bread|wheat bread|whole wheat toast|brown bread', 'Bread, whole-wheat', 32, 32),
  c('bagel', 'Bagels, wheat', 98),
  c('english muffin', 'Muffins, English, wheat', 57),
  c('croissant', 'Croissants, butter', 57),
  c('tortilla|flour tortilla|wrap', 'Tortillas, ready-to-bake or -fry, flour, refrigerated', 48),
  c('corn tortilla', 'Tortillas, ready-to-bake or -fry, corn', 24),
  c('pancake', 'Pancakes, plain', 38),
  c('waffle', 'Waffles, plain', 75),
  c('potato|baked potato', 'Potatoes, baked, flesh and skin, without salt', 173, undefined, 122),
  c('sweet potato', 'Sweet potato, cooked, baked in skin, flesh, without salt', 114, undefined, 200),
  c('banana', 'Bananas, raw', 118, undefined, 150),
  c('apple', 'Apples, raw, with skin', 182, undefined, 125),
  c('orange', 'Oranges, raw', 131, undefined, 180),
  c('strawberry', 'Strawberries, raw', 12, undefined, 152),
  c('blueberry', 'Blueberries, raw', undefined, undefined, 148),
  c('grape', 'Grapes, red or green (European type, such as Thompson seedless), raw', 5, undefined, 151),
  c('avocado', 'Avocados, raw', 150, undefined, 150),
  c('mango', 'Mangos, raw', 336, undefined, 165),
  c('pineapple', 'Pineapple, raw', undefined, 84, 165),
  c('watermelon', 'Watermelon, raw', undefined, 286, 152),
  c('raisin', 'Raisins, dark, seedless', undefined, undefined, 145),
  c('date', 'Dates, medjool', 24),
  c('broccoli', 'Broccoli, cooked, boiled, drained, without salt', undefined, undefined, 156),
  c('carrot', 'Carrots, raw', 61, undefined, 128),
  c('spinach', 'Spinach, raw', undefined, undefined, 30),
  c('tomato', 'Tomatoes, red, ripe, raw', 123, 20, 180),
  c('cucumber', 'Cucumber, with peel, raw', 301, 7, 104),
  c('lettuce|salad|green salad', 'Lettuce, green leaf, raw', undefined, undefined, 36),
  c('pepper|bell pepper|red pepper', 'Peppers, sweet, red, raw', 119, undefined, 149),
  c('onion', 'Onions, raw', 110, 14, 160),
  c('corn', 'Corn, sweet, yellow, cooked, boiled', 103, undefined, 149),
  c('mushroom', 'Mushrooms, white, raw', 18, undefined, 70),
  c('asparagus', 'Asparagus, cooked, boiled, drained', 15, undefined, 180),
  c('black bean|bean', 'Beans, black, mature seeds, cooked, boiled', undefined, undefined, 172),
  c('chickpea', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled', undefined, undefined, 164),
  c('lentil', 'Lentils, mature seeds, cooked, boiled, without salt', undefined, undefined, 198),
  c('edamame', 'Edamame, frozen, prepared', undefined, undefined, 155),
  c('hummus', 'Hummus, commercial', undefined, undefined, 246),
  c('milk|whole milk', 'Milk, whole, 3.25% milkfat, with added vitamin D', undefined, undefined, 244),
  c(
    '2% milk|semi skimmed milk|reduced fat milk',
    'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D',
    undefined,
    undefined,
    244,
  ),
  c(
    'skim milk|nonfat milk|fat free milk',
    'Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)',
    undefined,
    undefined,
    245,
  ),
  c('almond milk', 'Beverages, almond milk, unsweetened, shelf stable', undefined, undefined, 262),
  c('greek yogurt|yogurt|yoghurt|greek yoghurt', 'Yogurt, Greek, plain, nonfat', 170, undefined, 245),
  c('cottage cheese', 'Cheese, cottage, lowfat, 2% milkfat', undefined, undefined, 226),
  c('cheese|cheddar|cheddar cheese', 'Cheese, cheddar', 28, 28, 113),
  c('mozzarella', 'Cheese, mozzarella, whole milk', 28, 28, 112),
  c('butter', 'Butter, salted', undefined, undefined, 227),
  c('olive oil|oil', 'Oil, olive, salad or cooking', undefined, undefined, 216),
  c('peanut butter', 'Peanut butter, smooth style, with salt', undefined, undefined, 258),
  c('almond', 'Nuts, almonds', 1.2, undefined, 143),
  c('walnut', 'Nuts, walnuts, english', 4, undefined, 117),
  c('cashew', 'Nuts, cashew nuts, raw', 1.6, undefined, 137),
  c('peanut', 'Peanuts, all types, dry-roasted, without salt', 1, undefined, 146),
  c('honey', 'Honey', undefined, undefined, 339),
  c('sugar', 'Sugars, granulated', undefined, undefined, 200),
  c('jam|jelly', 'Jams and preserves', undefined, undefined, 320),
  c('mayonnaise|mayo', 'Salad dressing, mayonnaise', undefined, undefined, 220),
  c('ketchup', 'Catsup', undefined, undefined, 240),
  c('whey|whey protein|protein powder|protein shake|protein', 'Beverages, Protein powder whey based', 30),
  c('coffee|black coffee', 'Beverages, coffee, brewed, prepared with tap water', undefined, undefined, 237),
  c('orange juice', 'Orange juice, raw', undefined, undefined, 248),
  c('beer', 'Alcoholic beverage, beer, all', 356, undefined, 237),
  c('red wine|wine', 'Alcoholic beverage, wine, table, red', 147, undefined, 236),
  c('pizza', 'PIZZA HUT 14" Cheese Pizza, Pan Crust', undefined, 113),
  c('hamburger|burger', 'Fast foods, hamburger, single, regular patty, with condiments', 106),
  c('burrito', 'Fast foods, burrito, with beans', 109),
  c('potato chip|chip|crisp', 'Snacks, potato chips, plain, salted', 2),
  c('dark chocolate|chocolate', 'Chocolate, dark, 70-85% cacao solids', 10),
  c('milk chocolate', 'Candies, milk chocolate', 7),
  c('ice cream', 'Ice creams, vanilla', undefined, undefined, 132),
];

/** Lowercase words, singular, so "blueberries" and "blueberry" are the same. */
const nameWords = (name: string) => singular(name).map((w) => w.replace(/([^aeiou])ie$/, '$1y'));

let byName: Map<string, BaseFood> | undefined;
export function foodNamed(name: string): BaseFood | null {
  byName ??= new Map(LIST.map((r) => [r[0], toFood(r)]));
  return byName.get(name) ?? null;
}

const commonIndex = COMMON.flatMap((common) => common.names.map((n) => ({ common, words: nameWords(n) })));
/** The everyday food that covers the most of what was typed. */
function findCommon(typed: string[]): { common: Common; words: number } | null {
  const hits = commonIndex
    .filter(({ words }) => words.every((w) => typed.includes(w)))
    .sort(
      (a, b) =>
        b.words.length - a.words.length ||
        // "chicken rice" with nothing better: the last word is usually the food itself.
        Number(b.words.includes(typed.at(-1)!)) - Number(a.words.includes(typed.at(-1)!)),
    );
  return hits[0] ? { common: hits[0].common, words: hits[0].words.length } : null;
}

let index: { row: (typeof LIST)[number]; words: string[] }[] | undefined;
/** Best matches first. Short plain names come before brands and long descriptions. */
export function searchFoods(query: string, limit = 25): BaseFood[] {
  const typed = nameWords(query);
  if (typed.length === 0) return [];
  index ??= LIST.map((row) => ({ row, words: nameWords(row[0]) }));
  const common = findCommon(typed);
  const known = common?.words === typed.length ? foodNamed(common.common.food) : null;
  const hits = index
    .filter(({ words }) => typed.every((t) => words.some((w) => w.startsWith(t))))
    .map(({ row, words }) => ({
      row,
      rank:
        words.length +
        (words[0].startsWith(typed[0]) ? 0 : 6) +
        (typed.every((t) => words.includes(t)) ? 0 : 4) +
        (/[A-Z]{3}/.test(row[0]) ? 5 : 0) +
        // People log what they eat, not what is in the packet.
        (/\b(dry|dried|mix|condensed|powder|crude)\b/.test(row[0]) ? 6 : 0),
    }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((h) => toFood(h.row));
  return known ? [known, ...hits.filter((h) => h.name !== known.name)].slice(0, limit) : hits;
}

export type MealItem = Nutrients & {
  /** As typed, tidied up. */
  name: string;
  portion: string;
  grams: number | null;
  /** What the numbers come from. Null when nothing fits and they have to be typed in. */
  source: string | null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;
export const NOTHING: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function scale(n: Nutrients, by: number): Nutrients {
  return {
    kcal: Math.round(n.kcal * by),
    protein: round1(n.protein * by),
    carbs: round1(n.carbs * by),
    fat: round1(n.fat * by),
  };
}

export function total(items: Nutrients[]): Nutrients {
  const sum = items.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fat: t.fat + i.fat }),
    NOTHING,
  );
  return scale(sum, 1);
}

const UNITS: [RegExp, string][] = [
  [/^(g|gram|grams|gr)$/, 'g'],
  [/^(kg|kilo|kilos|kilogram|kilograms)$/, 'kg'],
  [/^(oz|ounce|ounces)$/, 'oz'],
  [/^(lb|lbs|pound|pounds)$/, 'lb'],
  [/^(ml|milliliters?|millilitres?)$/, 'ml'],
  [/^(cup|cups|bowl|bowls|glass|glasses|mug|mugs)$/, 'cup'],
  [/^(tbsp|tbsps|tablespoons?)$/, 'tbsp'],
  [/^(tsp|tsps|teaspoons?)$/, 'tsp'],
  [/^(slices?|rashers?|strips?)$/, 'slice'],
  [/^(scoops?|servings?|pieces?|cans?|tins?|bars?|fillets?)$/, 'piece'],
  [/^(handfuls?)$/, 'handful'],
];
const WEIGHT: Record<string, number> = { g: 1, kg: 1000, oz: 28.35, lb: 453.6, ml: 1, handful: 28 };
const SMALL: Record<string, number> = { half: 0.5, quarter: 0.25, a: 1, an: 1, some: 1, one: 1 };

function weigh(amount: number, unit: string | null, common: Common | null): number | null {
  if (unit && WEIGHT[unit]) return amount * WEIGHT[unit];
  const cup = common?.cup ?? null;
  if (unit === 'cup') return cup && amount * cup;
  // Without a cup weight, water's is close enough for a spoon.
  if (unit === 'tbsp') return (amount * (cup ?? 240)) / 16;
  if (unit === 'tsp') return (amount * (cup ?? 240)) / 48;
  const piece = unit === 'slice' ? (common?.slice ?? common?.piece) : (common?.piece ?? common?.slice);
  // Things nobody counts, like rice, are taken as one cup.
  return piece ? amount * piece : cup && amount * cup;
}

/** Looks a food up and works out its numbers. `grams` wins over amount and unit. */
export function foodItem(name: string, amount = 1, unit: string | null = null, grams?: number): MealItem {
  const words = nameWords(name);
  const match = findCommon(words);
  // An everyday word may be only part of the name: "chicken soup" is not chicken.
  const common = match && match.words >= words.filter((w) => !PLAIN.has(w)).length ? match.common : null;
  const found = common ? foodNamed(common.food) : (searchFoods(name, 1)[0] ?? null);
  const weight = grams ?? weigh(amount, unit, common) ?? (found ? 100 : null);
  const numbers = found && weight ? scale(found, weight / 100) : NOTHING;
  const tidy = name.trim().replace(/^./, (l) => l.toUpperCase());
  return {
    ...numbers,
    name: tidy,
    portion: weight ? `${Math.round(weight)} g` : '',
    grams: weight && round1(weight),
    source: found?.name ?? null,
  };
}
// Words that do not change which food it is.
const PLAIN = new Set(
  'large small medium big fresh cooked grilled roasted roast baked steamed boiled sliced chopped plain organic ripe raw hot cold lean homemade skinless boneless'.split(
    ' ',
  ),
);

/** "2 scrambled eggs, 2 slices sourdough toast and 1 tbsp butter" */
export function parseMeal(text: string): MealItem[] {
  return text
    .split(/[,;\n+&]|\band\b|\bwith\b|\bplus\b/i)
    .map((part) =>
      wordsToDigits(part.replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4'))
        .replace(/(\d+) (\d+)\/(\d+)/g, (_, whole, n, d) => String(+whole + n / d))
        .replace(/(\d+)\/(\d+)/g, (_, n, d) => String(n / d))
        .replace(/(\d)(g|kg|oz|lb|lbs|ml)\b/g, '$1 $2')
        .replace(/^\s*(i (had|ate)|for (breakfast|lunch|dinner)( i had)?|had|ate|about|around)\s+/, '')
        .replace(/[.!?]+\s*$/, '')
        .trim(),
    )
    .filter((part) => /[a-z]/.test(part))
    .map((part) => {
      const words = part.split(/\s+/);
      let amount = 1;
      let unit: string | null = null;
      while (words.length > 1 && (SMALL[words[0]] !== undefined || /^\d*\.?\d+$/.test(words[0]))) {
        const word = words.shift()!;
        amount *= SMALL[word] ?? Number(word);
      }
      const known = words.length > 1 ? UNITS.find(([r]) => r.test(words[0])) : undefined;
      if (known) {
        unit = known[1];
        words.shift();
      }
      if (words.length > 1 && words[0] === 'of') words.shift();
      return foodItem(words.join(' '), amount, unit);
    });
}
