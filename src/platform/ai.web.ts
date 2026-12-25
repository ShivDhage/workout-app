// The browser preview has no model.
import type { InferSchema, ModelSchema } from 'expo-ai';

import type { AiStatus } from './ai';

export { schema } from 'expo-ai';

export const aiStatus = async (): Promise<AiStatus> => ({
  text: false,
  images: false,
  why: 'Needs the installed app on an iPhone with Apple Intelligence turned on.',
});
export const askAi = async <const S extends ModelSchema>(
  _instructions: string,
  _prompt: string,
  _schema: S,
  _image?: string,
): Promise<InferSchema<S>> => {
  throw new Error('No model here');
};
