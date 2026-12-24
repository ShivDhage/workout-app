import { schema } from 'expo-ai';
import { useEffect, useState } from 'react';

import { foodItem, type MealItem } from '@/domain/foods';
import { checkPicks, type Pick, type Request } from '@/domain/request';
import type { Exercise } from '@/domain/types';
import { aiStatus, askAi, type AiStatus } from '@/platform/ai';

export function useAi(): AiStatus | null {
  const [status, setStatus] = useState<AiStatus | null>(null);
  useEffect(() => {
    let live = true;
    aiStatus().then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, []);
  return status;
}

const MEAL = schema.array(
  schema.object({
    food: schema.string({ description: 'Plain food name, such as grilled chicken breast' }),
    grams: schema.number({ minimum: 1, maximum: 2000, description: 'Weight eaten, in grams' }),
  }),
  { maxItems: 12 },
);

/** Names the foods and guesses the weights. The numbers come from the food list, not from the model. */
export async function readMeal(text: string, image?: string): Promise<MealItem[]> {
  const items = await askAi(
    'You list the separate foods in a meal and how many grams of each were eaten. Use plain English food names. ' +
      'Judge weights from usual portions. Leave out anything you cannot identify.',
    image ? `List the foods in this photo.${text ? ` The person says: ${text}` : ''}` : `The meal: ${text}`,
    MEAL,
    image,
  );
  return items.map((i) => foodItem(i.food, null, null, i.grams));
}

/** Asks the model to choose from the pool. Returns null when the answer is not good enough to use. */
export async function pickWithAi(text: string, request: Request, pool: Exercise[]): Promise<Pick[] | null> {
  const names = pool.slice(0, 60).map((e) => e.name);
  if (names.length < 3) return null;
  const count = Math.min(9, Math.max(3, Math.round(request.minutes / 8)));
  const answer = await askAi(
    'You are a careful strength coach. Choose exercises for one workout from the allowed list only. ' +
      'Put big compound lifts first, cover the asked muscles evenly and do not repeat a movement.',
    `Request: ${text}\nTime: ${request.minutes} minutes\nChoose about ${count} exercises.`,
    schema.array(
      schema.object({
        name: schema.enum(names as [string, ...string[]]),
        sets: schema.integer({ minimum: 2, maximum: 5 }),
      }),
      { minItems: 3, maxItems: 9 },
    ),
  );
  const picks = checkPicks(answer, pool);
  return picks.length >= 3 ? picks : null;
}
