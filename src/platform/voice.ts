// Speech to text on the phone itself. Missing from Expo Go, so the module is looked up instead of imported.
import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModuleType } from 'expo-speech-recognition/build/ExpoSpeechRecognitionModule.types';

import type { Listening } from './voice.types';

const native = requireOptionalNativeModule<ExpoSpeechRecognitionModuleType>('ExpoSpeechRecognition');

export const voiceAvailable = native != null;

/** Returns a function that stops listening. */
export function listen({ onText, onEnd }: Listening): () => void {
  if (!native) {
    onEnd('Voice needs the installed app. Expo Go does not include it.');
    return () => {};
  }
  let problem: string | undefined;
  const subscriptions = [
    native.addListener('result', (e) => onText(e.results[0]?.transcript ?? '', e.isFinal)),
    native.addListener('error', (e) => {
      if (e.error === 'not-allowed') problem = 'Allow the microphone and speech recognition in Settings.';
      else if (e.error !== 'aborted' && e.error !== 'no-speech') problem = 'Could not hear that. Try again.';
    }),
    native.addListener('end', () => finish()),
  ];
  const finish = () => {
    subscriptions.forEach((s) => s.remove());
    onEnd(problem);
  };
  (async () => {
    const allowed = await native.requestPermissionsAsync();
    if (!allowed.granted) {
      problem = 'Allow the microphone and speech recognition in Settings.';
      finish();
      return;
    }
    native.start({
      lang: 'en-US',
      interimResults: true,
      continuous: false,
      requiresOnDeviceRecognition: native.supportsOnDeviceRecognition(),
      contextualStrings: ['reps', 'RPE', 'pounds', 'kilos', 'for'],
    });
  })().catch(() => {
    problem = 'Voice did not start.';
    finish();
  });
  return () => native.stop();
}
