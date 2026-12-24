// Ways into the app from outside it: holding the app icon, Siri, Shortcuts and the Action button.
import { requireOptionalNativeModule } from 'expo';
import * as QuickActions from 'expo-quick-actions';

export type Entry = 'start' | 'meal' | 'weight';
const ENTRIES: readonly string[] = ['start', 'meal', 'weight'];
const isEntry = (id: string): id is Entry => ENTRIES.includes(id);

type Invocation = { id: string; name: string };
type Intents = {
  getPendingInvocationsAsync(): Promise<Invocation[]>;
  removePendingInvocationAsync(id: string): Promise<void>;
  addListener(event: 'onIntent', listener: (event: Invocation) => void): { remove(): void };
};
const intents = requireOptionalNativeModule<Intents>('ExpoAppIntents');
export const siriAvailable = intents != null;

export function setIconMenu(workout: string | null) {
  QuickActions.setItems([
    {
      id: 'start',
      title: 'Start today’s workout',
      subtitle: workout,
      icon: 'symbol:dumbbell.fill',
    },
    { id: 'meal', title: 'Log a meal', icon: 'symbol:fork.knife' },
    { id: 'weight', title: 'Log weight', icon: 'symbol:scalemass.fill' },
  ]).catch(() => {});
}

let first = QuickActions.initial;

/** Calls `open` for the entry that launched the app and for each one after it. Returns how to stop. */
export function listenForEntries(open: (entry: Entry) => void): () => void {
  if (first && isEntry(first.id)) open(first.id);
  first = undefined;
  const icon = QuickActions.addListener((action) => {
    if (isEntry(action.id)) open(action.id);
  });
  // Requests wait in a queue, so one made while the app was closed is not lost. Only the newest matters.
  const drain = async () => {
    try {
      const waiting = (await intents?.getPendingInvocationsAsync()) ?? [];
      for (const w of waiting) await intents?.removePendingInvocationAsync(w.id);
      const last = waiting.at(-1);
      if (last && isEntry(last.name)) open(last.name);
    } catch {}
  };
  drain();
  const siri = intents?.addListener('onIntent', drain);
  return () => {
    icon.remove();
    siri?.remove();
  };
}
