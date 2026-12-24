import type { Listening } from './voice.types';

export const voiceAvailable = false;

export function listen({ onEnd }: Listening): () => void {
  onEnd('Voice works in the installed app only.');
  return () => {};
}
