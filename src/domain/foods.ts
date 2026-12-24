// Finds foods in the built-in list and reads meals typed in plain words. Works offline.
import rows from '@/data/foods.json';

import type { Nutrients } from './diary';
import { nameWords as singular } from './import';
import { wordsToDigits } from './voice';

/** Numbers are per 100 g. */
export type BaseFood = Nutrients & { name: string };
/**
 * What one piece, slice or cup weighs, in grams. Only a usual size: people can change the grams. `usual` is a helping
 * when no amount is said, for what nobody eats by the piece or by the cup: a spoon of butter, a handful of almonds.
 */
type Common = { names: string[]; food: string; piece?: number; slice?: number; cup?: number; usual?: number };

const LIST = rows as [string, number, number, number, number][];
const toFood = ([name, kcal, protein, carbs, fat]: (typeof LIST)[number]): BaseFood => ({
  name,
  kcal,
  protein,
  carbs,
  fat,
});

// Everyday words for the list's formal names. Order matters: the first match with the most words wins.
const c = (names: string, food: string, piece?: number, slice?: number, cup?: number, usual?: number): Common => ({
  names: names.split('|'),
  food,
  piece,
  slice,
  cup,
  usual,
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
  c('bacon', 'Pork, cured, bacon, cooked, baked', 8, 8, undefined, 16),
  c('ham', 'Ham, sliced, regular (approximately 11% fat)', 28, 28),
  c('salmon', 'Fish, salmon, Atlantic, farmed, cooked', 170),
  c('tuna|canned tuna|can of tuna', 'Fish, tuna, light, canned in water, drained solids', 165, undefined, 154),
  c('cod|white fish', 'Fish, cod, Atlantic, cooked, dry heat', 180),
  c('shrimp|prawn', 'Crustaceans, shrimp, cooked', 6, undefined, 145, 85),
  c('tofu', 'HOUSE FOODS Premium Firm Tofu', undefined, 85, 250),
  c('rice|white rice|jasmine rice|cooked rice', 'Rice, white, long-grain, cooked', undefined, undefined, 158),
  c('brown rice', 'Rice, brown, long-grain, cooked', undefined, undefined, 195),
  c('pasta|spaghetti|noodle|macaroni|penne', 'Pasta, cooked, without added salt', undefined, undefined, 140),
  c('quinoa', 'Quinoa, cooked', undefined, undefined, 185),
  c('couscous', 'Couscous, cooked', undefined, undefined, 157),
  c('oat|rolled oat|dry oat', 'Cereals, oats, regular and quick, not fortified, dry', undefined, undefined, 81, 40),
  c('oatmeal|porridge', 'Cereals, oats, regular and quick, cooked with water, without salt', undefined, undefined, 234),
  c('granola', 'Cereals ready-to-eat, granola, homemade', undefined, undefined, 122, 50),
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
  c('strawberry', 'Strawberries, raw', 12, undefined, 152, 152),
  c('blueberry', 'Blueberries, raw', undefined, undefined, 148),
  c('grape', 'Grapes, red or green (European type, such as Thompson seedless), raw', 5, undefined, 151, 100),
  c('avocado', 'Avocados, raw', 150, undefined, 150),
  c('mango', 'Mangos, raw', 336, undefined, 165),
  c('pineapple', 'Pineapple, raw', undefined, 84, 165),
  c('watermelon', 'Watermelon, raw', undefined, 286, 152),
  c('raisin', 'Raisins, dark, seedless', undefined, undefined, 145, 40),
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
  c('mushroom', 'Mushrooms, white, raw', 18, undefined, 70, 70),
  c('asparagus', 'Asparagus, cooked, boiled, drained', 15, undefined, 180, 90),
  c('black bean|bean', 'Beans, black, mature seeds, cooked, boiled', undefined, undefined, 172),
  c('chickpea', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled', undefined, undefined, 164),
  c('lentil', 'Lentils, mature seeds, cooked, boiled, without salt', undefined, undefined, 198),
  c('edamame', 'Edamame, frozen, prepared', undefined, undefined, 155),
  c('hummus', 'Hummus, commercial', undefined, undefined, 246, 30),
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
  c('mozzarella', 'Cheese, mozzarella, whole milk', 28, 28, 112, 28),
  c('butter', 'Butter, salted', undefined, undefined, 227, 14),
  c('olive oil|oil', 'Oil, olive, salad or cooking', undefined, undefined, 216, 14),
  c('peanut butter', 'Peanut butter, smooth style, with salt', undefined, undefined, 258, 32),
  c('almond', 'Nuts, almonds', 1.2, undefined, 143, 28),
  c('walnut', 'Nuts, walnuts, english', 4, undefined, 117, 28),
  c('cashew', 'Nuts, cashew nuts, raw', 1.6, undefined, 137, 28),
  c('peanut', 'Peanuts, all types, dry-roasted, without salt', 1, undefined, 146, 28),
  c('honey', 'Honey', undefined, undefined, 339, 21),
  c('sugar', 'Sugars, granulated', undefined, undefined, 200, 4),
  c('jam|jelly', 'Jams and preserves', undefined, undefined, 320, 20),
  c('mayonnaise|mayo', 'Salad dressing, mayonnaise', undefined, undefined, 220, 14),
  c('ketchup', 'Catsup', undefined, undefined, 240, 17),
  c('whey|whey protein|protein powder|protein shake|protein', 'Beverages, Protein powder whey based', 30),
  c(
    'coffee|black coffee|espresso|americano',
    'Beverages, coffee, brewed, prepared with tap water',
    undefined,
    undefined,
    237,
  ),
  c('orange juice', 'Orange juice, raw', undefined, undefined, 248),
  c('beer', 'Alcoholic beverage, beer, all', 356, undefined, 237),
  c('red wine|wine', 'Alcoholic beverage, wine, table, red', 147, undefined, 236),
  c('pizza', 'PIZZA HUT 14" Cheese Pizza, Pan Crust', undefined, 113),
  c('hamburger|burger', 'Fast foods, hamburger, single, regular patty, with condiments', 106),
  c('burrito', 'Fast foods, burrito, with beans', 109),
  c('potato chip|chip|crisp', 'Snacks, potato chips, plain, salted', 2, undefined, undefined, 28),
  c('dark chocolate|chocolate', 'Chocolate, dark, 70-85% cacao solids', 10, undefined, undefined, 28),
  c('milk chocolate', 'Candies, milk chocolate', 7, undefined, undefined, 28),
  c('ice cream', 'Ice creams, vanilla', 66, undefined, 132, 132),
  c(
    'water|sparkling water|tap water|glass of water|sparkling mineral water|mineral water',
    'Water',
    500,
    undefined,
    237,
    237,
  ),
  c('coke|cola|coca cola|soda|pepsi', 'Beverages, carbonated, cola', 355, undefined, 240),
  c(
    'diet coke|coke zero|diet cola|diet soda|diet pepsi|pepsi max',
    'Beverages, carbonated, low calorie, cola or pepper-type, with aspartame',
    355,
    undefined,
    240,
  ),
  c('sprite|lemon lime soda', 'Beverages, carbonated, lemon-lime soda, no caffeine', 355, undefined, 240),
  c(
    'latte|caffe latte|flat white',
    'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D',
    300,
    undefined,
    240,
  ),
  c('cappuccino', 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D', 160, undefined, 160),
  c('tea|black tea|cup of tea', 'Beverages, tea, black, brewed, prepared with tap water', undefined, undefined, 237),
  c('green tea', 'Beverages, tea, green, brewed', undefined, undefined, 237),
  c('energy drink|red bull', 'Beverages, Energy drink, RED BULL', 250, undefined, 240),
  c('white wine', 'Alcoholic beverage, wine, table, white', 147, undefined, 236, 147),
  c('vodka|gin|rum|whiskey|whisky|tequila', 'Alcoholic beverage, distilled, all (gin, rum, vodka', 42),
  c('soy milk', 'SILK Plain, soymilk', undefined, undefined, 243),
  c('half and half|half n half', 'Cream, fluid, half and half', undefined, undefined, 242, 15),
  c('cream|heavy cream|whipping cream', 'Cream, fluid, heavy whipping', undefined, undefined, 238, 15),
  c('sour cream', 'Cream, sour, cultured', undefined, undefined, 230, 30),
  c('cream cheese', 'Cheese, cream', undefined, undefined, 232, 29),
  c('parmesan|parmesan cheese', 'Cheese, parmesan, grated', undefined, undefined, 100, 10),
  c('swiss cheese', 'Cheese, swiss', 28, 28),
  c('feta|feta cheese', 'Cheese, feta', undefined, undefined, 150, 28),
  c('egg yolk', 'Egg, yolk, raw, fresh', 17),
  c('hot dog|hotdog|frankfurter', 'Frankfurter, beef, heated', 48),
  c('taco|beef taco', 'Fast foods, taco with beef, cheese and lettuce, hard shell', 78),
  c('soft taco', 'Fast foods, taco with beef, cheese and lettuce, soft', 99),
  c('quesadilla|chicken quesadilla', 'Fast foods, quesadilla, with chicken', 180),
  c('nacho', 'Fast foods, nachos, with cheese', undefined, undefined, undefined, 113),
  c('chicken nugget|nugget', "McDONALD'S, Chicken McNUGGETS", 16, undefined, undefined, 96),
  c('chicken wing|wing|buffalo wing', 'Chicken, wing, meat and skin, cooked, roasted', 32, undefined, undefined, 128),
  c('chicken tender|chicken strip|chicken finger', 'Fast foods, chicken tenders', 45, undefined, undefined, 135),
  c('fried chicken', 'Chicken, meat only, cooked, fried', undefined, undefined, 140, 140),
  c('ground turkey|turkey mince', 'Turkey, Ground, cooked', undefined, undefined, 140, 113),
  c('turkey bacon', 'Bacon, turkey, microwaved', 8, 8, undefined, 16),
  c(
    'sausage|pork sausage|breakfast sausage',
    'Pork sausage, link/patty, cooked, pan-fried',
    27,
    undefined,
    undefined,
    54,
  ),
  c('italian sausage', 'Sausage, Italian, pork, mild, cooked', 83),
  c('meatball', 'Meatballs, frozen, Italian style', 28, undefined, undefined, 112),
  c('pork chop', 'Pork, fresh, loin, top loin (chops), boneless', 145),
  c('pork|pork tenderloin', 'Pork, fresh, loin, tenderloin, cooked', undefined, 28, 140, 113),
  c('lamb', 'Lamb, cooked', undefined, 28, 140, 113),
  c('pepperoni', 'Pepperoni, beef and pork, sliced', 2, 2, undefined, 28),
  c('beef jerky|jerky', 'Snacks, beef jerky, chopped and formed', 20, undefined, undefined, 28),
  c('fish|tilapia', 'Fish, tilapia, cooked, dry heat', 113),
  c('crab', 'Crustaceans, crab, blue, cooked, moist heat', undefined, undefined, 118, 85),
  c('fish stick|fish finger', 'Fish, fish sticks, frozen, prepared', 24, undefined, undefined, 96),
  c('french fry|fry', 'Fast foods, potato, french fried in vegetable oil', undefined, undefined, undefined, 117),
  c('mashed potato', 'Potatoes, mashed, home-prepared, whole milk and butter added', undefined, undefined, 210),
  c('hash brown', 'Potatoes, hash brown, frozen, plain, prepared', 53, undefined, 156),
  c('onion ring', 'Restaurant, family style, onion rings', 15, undefined, undefined, 90),
  c('mac cheese|macaroni cheese|mac n cheese', 'Macaroni and cheese, frozen entree', undefined, undefined, 200),
  c('lasagna|lasagne', 'Lasagna with meat sauce, frozen, prepared', undefined, undefined, undefined, 250),
  c('chili|chilli', 'Chili with beans, canned', undefined, undefined, 256),
  c('fried rice', 'Restaurant, Chinese, fried rice, without meat', undefined, undefined, 137),
  c('orange chicken', 'Restaurant, Chinese, orange chicken', undefined, undefined, undefined, 200),
  c('lo mein|chow mein', 'Restaurant, Chinese, vegetable lo mein, without meat', undefined, undefined, 136),
  c('ramen|instant noodle|instant ramen', 'Soup, ramen noodle, any flavor, dry', 85),
  c('rice noodle', 'Rice noodles, cooked', undefined, undefined, 176),
  c('cereal|corn flake', 'Cereals ready-to-eat, RALSTON Corn Flakes', undefined, undefined, 28, 40),
  c('cheerio', 'Cereals ready-to-eat, GENERAL MILLS, CHEERIOS', undefined, undefined, 28, 40),
  c('rice cake', 'Snacks, rice cakes, brown rice, plain, unsalted', 9),
  c('granola bar|cereal bar', 'Snacks, granola bars, hard, plain', 25),
  c('clif bar|energy bar', 'Snacks, CLIF BAR, mixed flavors', 60),
  c('pita|pita bread', 'Bread, pita, white', 60),
  c('naan|naan bread', 'Bread, naan, plain, refrigerated', 90),
  c('bun|hamburger bun|burger bun|roll', 'Rolls, hamburger or hotdog, plain', 44),
  c(
    'vegetable|veggie|veg|mixed vegetable|mixed veggie',
    'Vegetables, mixed, frozen, cooked, boiled',
    undefined,
    undefined,
    182,
    91,
  ),
  c('green bean', 'Beans, snap, green, cooked, boiled', undefined, undefined, 125),
  c('pea|green pea', 'Peas, green, cooked, boiled, drained', undefined, undefined, 160, 80),
  c('cauliflower', 'Cauliflower, cooked, boiled, drained, without salt', undefined, undefined, 124),
  c('zucchini|courgette', 'Squash, summer, zucchini, cooked, boiled', 196, undefined, 180),
  c('kale', 'Kale, raw', undefined, undefined, 21),
  c('cabbage', 'Cabbage, raw', undefined, undefined, 89),
  c('brussels sprout|sprout', 'Brussels sprouts, cooked, boiled, drained, without salt', 21, undefined, 156, 156),
  c('celery', 'Celery, raw', 40, undefined, 101),
  c('refried bean', 'Refried beans, canned, traditional style', undefined, undefined, 238),
  c('raspberry', 'Raspberries, raw', undefined, undefined, 123),
  c('blackberry', 'Blackberries, raw', undefined, undefined, 144),
  c('berry|mixed berry', 'Blueberries, raw', undefined, undefined, 148),
  c('pear', 'Pears, raw', 178, undefined, 140),
  c('peach', 'Peaches, yellow, raw', 150, undefined, 154),
  c('plum', 'Plums, raw', 66, undefined, 165),
  c('cherry', 'Cherries, sweet, raw', 8, undefined, 154, 154),
  c('kiwi|kiwifruit', 'Kiwifruit, green, raw', 69, undefined, 180),
  c('grapefruit', 'Grapefruit, raw, pink and red, all areas', 246, undefined, 230),
  c('popcorn', 'Snacks, popcorn, air-popped', undefined, undefined, 8, 24),
  c('pretzel', 'Snacks, pretzels, hard, plain, salted', 6, undefined, undefined, 28),
  c('cracker|saltine', 'Crackers, saltines', 3, undefined, undefined, 15),
  c('tortilla chip', 'Tortilla chips, yellow, plain, salted', 2.5, undefined, undefined, 28),
  c('cookie|chocolate chip cookie|biscuit', 'Cookies, chocolate chip, soft-type', 16),
  c('brownie', 'Cookies, brownies', 56),
  c('donut|doughnut|glazed donut', 'Doughnuts, yeast-leavened, glazed', 60),
  c('muffin|blueberry muffin', 'Muffins, blueberry', 113),
  c('cheesecake', 'Cake, cheesecake', 80, 80),
  c('trail mix|mixed nut|nut', 'Snacks, trail mix', undefined, undefined, 150, 28),
  c('pistachio', 'Nuts, pistachio nuts, raw', 0.7, undefined, 123, 28),
  c('chia|chia seed', 'Seeds, chia seeds, dried', undefined, undefined, 162, 12),
  c('almond butter', 'Nuts, almond butter, plain, without salt added', undefined, undefined, 250, 32),
  c('nutella|hazelnut spread', 'Chocolate-flavored hazelnut spread', undefined, undefined, 296, 37),
  c('maple syrup', 'Syrups, maple', undefined, undefined, 315, 20),
  c('syrup|pancake syrup', 'Syrups, table blends, pancake', undefined, undefined, 314, 40),
  c('salsa', 'Sauce, salsa, ready-to-serve', undefined, undefined, 259, 32),
  c('soy sauce', 'Soy sauce made from soy and wheat (shoyu)', undefined, undefined, 255, 16),
  c('ranch|ranch dressing', 'Salad dressing, ranch dressing', undefined, undefined, 240, 30),
  c('caesar dressing', 'Salad dressing, caesar dressing', undefined, undefined, 235, 30),
  c('mustard', 'Mustard, prepared, yellow', undefined, undefined, 249, 5),
  c('bbq sauce|barbecue sauce', 'Sauce, barbecue', undefined, undefined, 279, 35),
  c(
    'pasta sauce|tomato sauce|marinara|marinara sauce',
    'Sauce, pasta, spaghetti/marinara, ready-to-serve',
    undefined,
    undefined,
    257,
    128,
  ),
  c('pesto', 'Sauce, pesto, ready-to-serve, refrigerated', undefined, undefined, 250, 30),
  c('gravy', 'Gravy, au jus, canned', undefined, undefined, 238, 60),
  c('coconut oil', 'Oil, coconut', undefined, undefined, 218, 14),
  c('margarine', 'Margarine, 80% fat, stick', undefined, undefined, 227, 14),
  c('tempeh', 'Tempeh, cooked', undefined, undefined, 166, 85),
];

/** Lowercase words, singular, so "blueberries" and "blueberry" are the same. */
const nameWords = (name: string) => singular(name).map((w) => w.replace(/([^aeiou])ie$/, '$1y'));

let byName: Map<string, BaseFood> | undefined;
export function foodNamed(name: string): BaseFood | null {
  byName ??= new Map([['Water', 0, 0, 0, 0] as (typeof LIST)[number], ...LIST].map((r) => [r[0], toFood(r)]));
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
  /** The food or its weight is not certain, so it is worth a look. */
  guess?: boolean;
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
  [/^(l|liters?|litres?)$/, 'l'],
  [/^(cup|cups|bowl|bowls|glass|glasses|mug|mugs)$/, 'cup'],
  [/^(plates?|platefuls?)$/, 'plate'],
  [/^(tbsp|tbsps|tablespoons?|spoons?|spoonfuls?)$/, 'tbsp'],
  [/^(tsp|tsps|teaspoons?)$/, 'tsp'],
  [/^(slices?|rashers?|strips?)$/, 'slice'],
  [/^(scoops?|servings?|pieces?|cans?|tins?|bottles?|bars?|fillets?|shots?)$/, 'piece'],
  [/^(handfuls?)$/, 'handful'],
];
const WEIGHT: Record<string, number> = { g: 1, kg: 1000, oz: 28.35, lb: 453.6, ml: 1, l: 1000, handful: 28 };
const SMALL: Record<string, number> = {
  half: 0.5,
  quarter: 0.25,
  a: 1,
  an: 1,
  one: 1,
  double: 2,
  couple: 2,
  few: 3,
  dozen: 12,
};

/** Grams, or null when nothing says what one of them weighs. `amount` is null when none was given. */
function weigh(amount: number | null, unit: string | null, common: Common | null): number | null {
  const n = amount ?? 1;
  if (unit && WEIGHT[unit]) return n * WEIGHT[unit];
  const cup = common?.cup ?? null;
  // Without a cup weight, water's is close enough for a spoon.
  if (unit === 'tbsp') return (n * (cup ?? 240)) / 16;
  if (unit === 'tsp') return (n * (cup ?? 240)) / 48;
  if (unit === 'cup') return cup && n * cup;
  // A plate of rice is about two cups.
  if (unit === 'plate') return cup ? n * cup * 2 : (common?.usual ?? common?.piece ?? null);
  if (!common) return null;
  const { piece, slice, usual } = common;
  const one =
    unit === 'slice'
      ? (slice ?? piece ?? usual)
      : amount === null
        ? (usual ?? piece ?? slice ?? cup)
        : (piece ?? slice ?? usual ?? cup);
  return one ? n * one : null;
}

// What a dish is made with, not a dish. Only for people who name them.
const INGREDIENT =
  /^(oil|fish oil|salad dressing|dressing|spices|seasoning|candies|infant|babyfood|gravy|leavening|vegetable oil)\b/i;
const PACKET = /\b(dry|dried|mix|powder|powdered|condensed|dehydrated|concentrate|uncooked)\b/i;

/** The nearest row for something that is not an everyday food. Dressings and dry packets are left out. */
function nearest(name: string): BaseFood | null {
  const typed = name.toLowerCase();
  const fine = (pattern: RegExp, food: string) => {
    const word = food.match(pattern)?.[0].toLowerCase();
    return !word || typed.includes(word);
  };
  return searchFoods(name, 40).find((f) => fine(INGREDIENT, f.name) && fine(PACKET, f.name)) ?? null;
}

/** Looks a food up and works out its numbers. `grams` wins over amount and unit. */
export function foodItem(
  name: string,
  amount: number | null = null,
  unit: string | null = null,
  grams?: number,
): MealItem {
  const words = nameWords(name);
  const match = findCommon(words);
  // An everyday word may be only part of the name: "chicken soup" is not chicken.
  const common = match && match.words >= words.filter((w) => !PLAIN.has(w)).length ? match.common : null;
  const known = grams ?? weigh(amount, unit, common);
  // Six of something with no known weight could be anything, so it is left to be typed in.
  const countable = known !== null || amount === null || amount === 1;
  const found = common ? foodNamed(common.food) : countable ? nearest(name) : null;
  const weight = found ? (known ?? 100) : known;
  const numbers = found && weight ? scale(found, weight / 100) : NOTHING;
  const tidy = name.trim().replace(/^./, (l) => l.toUpperCase());
  return {
    ...numbers,
    name: tidy,
    portion: weight ? `${Math.round(weight)} g` : '',
    grams: weight && round1(weight),
    source: found?.name ?? null,
    ...(found && (!common || known === null) ? { guess: true } : {}),
  };
}
// Words that do not change which food it is.
const PLAIN = new Set(
  'large small medium big fresh cooked grilled roasted roast baked steamed boiled sliced chopped plain organic ripe raw hot cold lean homemade skinless boneless'.split(
    ' ',
  ),
);

const FRACTIONS: [RegExp, string][] = [
  [/½/g, ' 1/2'],
  [/¼/g, ' 1/4'],
  [/¾/g, ' 3/4'],
];
// Said around a meal, not part of it.
const BEFORE =
  /^(?:(?:i(?:'ve|’ve)?|we)\s+)?(?:just\s+)?(?:had|have|having|ate|eat|eating|drank|drink|also|then|about|around|roughly|maybe|(?:for\s+)?(?:my\s+)?(?:breakfast|lunch|dinner|snack|supper)(?:\s+(?:was|i had|i ate)|\s*:)|for\s+(?:breakfast|lunch|dinner|supper|a snack))\s+/;
const AFTER =
  /\s+(?:(?:for|at|as)\s+(?:my\s+)?(?:breakfast|brunch|lunch|dinner|supper|a snack)|today|tonight|yesterday|this (?:morning|afternoon|evening))$/;
const NUMBER = String.raw`\d+(?:\.\d+)?|\.\d+`;
const unitOf = (word: string | undefined) => (word ? UNITS.find(([r]) => r.test(word))?.[1] : undefined) ?? null;

/** One food with its amount in front: "2.5 cups rice". */
function tidyPart(part: string): string {
  let text = part.trim().replace(/[.!?]+$/, '');
  for (let before = ''; before !== text;) {
    before = text;
    text = text.replace(BEFORE, '').replace(AFTER, '').trim();
  }
  // Number words become digits, but a range like 2-3 keeps its dash until it is read.
  text = wordsToDigits(text.replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1 to '))
    .replace(/(\d+) (\d+)\/(\d+)/g, (_, whole, n, d) => String(+whole + n / d))
    .replace(/(\d+)\/(\d+)/g, (_, n, d) => String(n / d))
    .replace(new RegExp(`(${NUMBER}) andahalf`), (_, n) => String(+n + 0.5))
    .replace(/^(?:an? )?(\S+) andahalf(?: of)?/, '1.5 $1')
    .replace(new RegExp(`(${NUMBER}) (?:to|or) (${NUMBER})`), (all, a, b) => (+a < +b ? String((+a + +b) / 2) : all))
    .replace(/(\d)\s*(g|kg|oz|lb|lbs|ml|l)\b/g, '$1 $2')
    .replace(new RegExp(`^(${NUMBER})\\s*[x×]\\s*`), '$1 ')
    .replace(new RegExp(`^(.+?)\\s+[x×]\\s*(${NUMBER})$`), '$2 $1');
  // "chicken breast 200 g", "whey (1 scoop)", "eggs 3"
  const behind = text.match(new RegExp(`^([^\\d(]+?)\\s*\\(?(${NUMBER})(?:\\s+([a-z]+))?\\)?$`));
  if (behind && (!behind[3] || unitOf(behind[3])) && !SMALL[text.split(' ')[0]])
    text = `${behind[2]} ${behind[3] ? `${behind[3]} ` : ''}${behind[1]}`;
  return text.trim();
}

/** "2 scrambled eggs, 2 slices sourdough toast and 1 tbsp butter" */
export function parseMeal(text: string): MealItem[] {
  return (
    FRACTIONS.reduce((t, [r, to]) => t.replace(r, to), text.toLowerCase())
      .replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.')
      .replace(/\b(mac(?:aroni)?) (?:and|&|n) cheese\b/g, 'mac cheese')
      .replace(/\bhalf (?:and|&) half\b/g, 'half n half')
      .replace(/\b(?:and|&) (?:a|1) half\b/g, 'andahalf')
      .replace(/\b(?:and|&) 1\/2\b/g, 'andahalf')
      // What goes in a drink is a splash, not a glass.
      .replace(/\b(coffee|tea) with (?:some |a splash of |a little )?(milk|cream)\b/g, '$1, 2 tbsp $2')
      .split(/[,;\n+&]|\band\b|\bwith\b|\bplus\b/)
      .map(tidyPart)
      .filter((part) => /[a-z]/.test(part))
      .map((part) => {
        // "3 egg omelet" is one omelet. The usual one has two eggs.
        const omelet = part.match(/^(\d+) eggs? (omelett?e?)$/);
        if (omelet) return { ...foodItem('omelet', +omelet[1] / 2), name: part };
        const words = part.split(/\s+/);
        let amount: number | null = null;
        const small = (w: string) => SMALL[w] ?? (/^\d*\.?\d+$/.test(w) ? Number(w) : null);
        while (words.length > 1) {
          const n = small(words[0]);
          if (n === null) {
            const filler = words[0] === 'some' || (words[0] === 'of' && amount !== null);
            if (!filler) break;
          } else amount = (amount ?? 1) * n;
          words.shift();
        }
        const unit = words.length > 1 ? unitOf(words[0]) : null;
        if (unit) words.shift();
        if (words.length > 1 && words[0] === 'of') words.shift();
        return foodItem(words.join(' ').replace(/^mac cheese$/, 'macaroni cheese'), amount, unit);
      })
  );
}
