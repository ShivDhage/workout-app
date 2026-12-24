// Short timer sounds. Music drops in volume while one plays and comes back after it.
import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  go: require('../../assets/sounds/go.wav'),
  rest: require('../../assets/sounds/rest.wav'),
  done: require('../../assets/sounds/done.wav'),
} as const;
export type Chime = keyof typeof SOURCES;

const players = new Map<Chime, AudioPlayer>();
let quiet: ReturnType<typeof setTimeout> | undefined;

/** Also heard with the ring switch on silent, because a missed rest timer is worse. Failures are ignored. */
export async function chime(name: Chime) {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
      shouldPlayInBackground: false,
      allowsRecording: false,
    });
    await setIsAudioActiveAsync(true);
    let player = players.get(name);
    if (!player) players.set(name, (player = createAudioPlayer(SOURCES[name])));
    await player.seekTo(0);
    player.play();
    clearTimeout(quiet);
    // Letting go of the audio session is what brings the music back up.
    quiet = setTimeout(() => setIsAudioActiveAsync(false).catch(() => {}), 1500);
  } catch {}
}
