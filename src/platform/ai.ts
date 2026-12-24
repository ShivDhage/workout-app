// The phone's own language model. Free, private and offline, but only on phones with Apple Intelligence (or Gemini
// Nano on Android), and missing from Expo Go. Every caller must work without it.
import { generateAsync, getAvailabilityAsync, type InferSchema, type ModelSchema } from 'expo-ai';

export { schema } from 'expo-ai';

export type AiStatus = { text: boolean; images: boolean; why: string };

const NO = (why: string): AiStatus => ({ text: false, images: false, why });

export async function aiStatus(): Promise<AiStatus> {
  try {
    const found = await getAvailabilityAsync();
    if (found.status === 'available') return { text: true, images: found.capabilities.images === 'supported', why: '' };
    if (found.status !== 'unavailable') return NO('The phone is still getting its model ready. Try again later.');
  } catch {}
  return NO('Needs the installed app on an iPhone with Apple Intelligence turned on.');
}

export async function askAi<const S extends ModelSchema>(
  instructions: string,
  prompt: string,
  schema: S,
  image?: string,
): Promise<InferSchema<S>> {
  const { value } = await generateAsync(prompt, {
    instructions,
    schema,
    images: image ? [{ uri: image }] : undefined,
    timeoutMs: 45_000,
  });
  return value;
}
