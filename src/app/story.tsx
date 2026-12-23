import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, useWindowDimensions, View } from 'react-native';

import { BACKGROUNDS, StoryCanvas, StoryCard } from '@/components/story-canvas';
import { readSettings } from '@/db/settings';
import { localDate, weekday, WEEKDAYS } from '@/domain/dates';
import { cardHeight, layoutStory, rowsFromSession, rowsFromWorkout, STORY } from '@/domain/story';
import { storeStoryPhoto, storyPhotoUri } from '@/platform/files';
import { capture, instagramAvailable, saveImages, shareImage, shareToInstagram } from '@/platform/story-export';
import { useExercises, usePatchSetting, useSetSetting, useWorkouts } from '@/state/data';
import { useSession } from '@/state/session';
import { useQuery } from '@/state/store';
import { Button, Choice, CommitField, Panel, Screen, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';

type Options = {
  format: 'full' | 'card';
  background: number;
  usePhoto: boolean;
  dim: number;
  card: 'light' | 'dark';
  mode: 'planned' | 'completed';
  weights: boolean;
  showHandle: boolean;
};
const DEFAULTS: Options = {
  format: 'full',
  background: 0,
  usePhoto: false,
  dim: 0.3,
  card: 'light',
  mode: 'planned',
  weights: false,
  showHandle: true,
};

export default function StoryScreen() {
  const { workoutId, sessionId } = useLocalSearchParams<{ workoutId?: string; sessionId?: string }>();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const session = useSession(sessionId ?? '');
  const raw = useQuery('settings', readSettings);
  const setSetting = useSetSetting();
  const patchSetting = usePatchSetting();
  const { width } = useWindowDimensions();
  const shots = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loadedPhoto, setLoadedPhoto] = useState<string | null>(null);
  const [instagram, setInstagram] = useState(false);

  useEffect(() => {
    instagramAvailable().then(setInstagram);
  }, []);

  const workout = workouts?.find((w) => w.id === workoutId);
  if (!raw || !exercises || (sessionId ? !session : !workout)) return null;

  let saved: Partial<Options> = {};
  try {
    saved = JSON.parse(raw.story_options ?? '{}');
  } catch {}
  // A finished workout starts on ticks; a plan starts on empty circles.
  const options: Options = {
    ...DEFAULTS,
    ...saved,
    mode: saved.mode ?? (session?.status === 'finished' ? 'completed' : 'planned'),
  };
  const set = (patch: Partial<Options>) => {
    setMessage('');
    patchSetting('story_options', patch);
  };

  const rows = session ? rowsFromSession(session) : rowsFromWorkout(workout!, exercises);
  const { pages, density } = layoutStory(rows);
  const current = Math.min(page, pages.length - 1);
  const date = session?.localDate ?? localDate();
  const warmups = rows.filter((r) => r.kind === 'warmup').length;
  const name = session?.name ?? workout!.name;
  const focus = workout?.focus ?? workouts?.find((w) => w.id === session?.workoutId)?.focus;
  const count = rows.length - warmups;
  const subtitle = [`${count} ${count === 1 ? 'exercise' : 'exercises'}${warmups ? ' + warm up' : ''}`, focus]
    .filter(Boolean)
    .join(' · ');
  const handle = (raw.handle ?? '').replace(/^@+/, '');
  const photoUri = options.usePhoto && raw.story_photo ? storyPhotoUri(raw.story_photo) : null;
  const ready = !photoUri || loadedPhoto === photoUri || options.format === 'card';
  const card = options.format === 'card';

  const pointScale = 1 / PixelRatio.get();
  const previewWidth = Math.min(width - 32, 320);
  const previewScale = previewWidth / (card ? STORY.cardWidth : STORY.width);

  const canvas = (index: number, scale: number, onPhotoLoad?: () => void) =>
    card ? (
      <StoryCard scale={scale} groups={pages[index]} density={density} options={options} />
    ) : (
      <StoryCanvas
        scale={scale}
        groups={pages[index]}
        density={density}
        options={options}
        day={WEEKDAYS[weekday(date)]}
        title={name}
        subtitle={pages.length > 1 ? `${subtitle} · ${index + 1} of ${pages.length}` : subtitle}
        handle={options.showHandle && handle ? `@${handle}` : ''}
        background={options.background}
        photoUri={photoUri}
        dim={options.dim}
        onPhotoLoad={onPhotoLoad}
      />
    );

  const exportPage = (index: number) =>
    capture(
      { current: shots.current[index] ?? null },
      card ? STORY.cardWidth : STORY.width,
      card ? cardHeight(pages[index], density) : STORY.height,
    );

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await task());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  const pickPhoto = () =>
    run(async () => {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled) return '';
      await setSetting('story_photo', await storeStoryPhoto(result.assets[0].uri));
      set({ usePhoto: true });
      return '';
    });

  return (
    <View style={{ flex: 1 }}>
      {/* Full-size copies kept off screen, so the preview's scaling never affects the export. */}
      <View pointerEvents="none" accessibilityElementsHidden style={{ position: 'absolute', left: -5000, top: 0 }}>
        {pages.map((_, i) => (
          <View
            key={`${options.format}-${i}`}
            collapsable={false}
            ref={(node) => {
              shots.current[i] = node;
            }}>
            {canvas(i, pointScale, i === 0 ? () => setLoadedPhoto(photoUri) : undefined)}
          </View>
        ))}
      </View>
      <Screen>
        <View style={{ alignSelf: 'center', borderRadius: 16, overflow: 'hidden' }}>
          {canvas(current, previewScale)}
        </View>
        {pages.length > 1 && (
          <Choice
            label="Image"
            options={pages.map((_, i) => String(i + 1))}
            value={String(current + 1)}
            onChange={(v) => v && setPage(Number(v) - 1)}
          />
        )}
        {instagram && (
          <Button
            kind="primary"
            label="Instagram story"
            disabled={busy || !ready}
            onPress={() =>
              run(async () => {
                await shareToInstagram(await exportPage(current), card);
                return '';
              })
            }
          />
        )}
        <Button
          kind={instagram ? 'secondary' : 'primary'}
          label={pages.length > 1 ? `Save ${pages.length} images` : 'Save image'}
          disabled={busy || !ready}
          onPress={() =>
            run(async () => {
              const uris: string[] = [];
              for (let i = 0; i < pages.length; i++) uris.push(await exportPage(i));
              await saveImages(uris);
              return 'Saved to Photos.';
            })
          }
        />
        <Button
          label="More"
          disabled={busy || !ready}
          onPress={() =>
            run(async () => {
              await shareImage(await exportPage(current));
              return '';
            })
          }
        />
        {message !== '' && <Text accessibilityLiveRegion="polite">{message}</Text>}

        <Panel>
          <Choice
            label="Format"
            options={['full', 'card'] as const}
            names={{ full: 'Full story', card: 'Card only (sticker)' }}
            value={options.format}
            onChange={(format) => format && set({ format })}
          />
          {!card && (
            <>
              <Choice
                label="Background"
                options={[...BACKGROUNDS.map((b) => b.name), 'My photo']}
                value={options.usePhoto ? 'My photo' : BACKGROUNDS[options.background]?.name}
                onChange={(v) => {
                  if (v === 'My photo') return raw.story_photo ? set({ usePhoto: true }) : pickPhoto();
                  set({
                    usePhoto: false,
                    background: Math.max(
                      0,
                      BACKGROUNDS.findIndex((b) => b.name === v),
                    ),
                  });
                }}
              />
              {options.usePhoto && (
                <>
                  <Button label="Choose another photo" onPress={pickPhoto} />
                  <Text variant="label" quiet>
                    Dimming
                  </Text>
                  <Stepper
                    label="dimming"
                    value={Math.round(options.dim * 100)}
                    display={`${Math.round(options.dim * 100)}%`}
                    step={10}
                    max={80}
                    onChange={(v) => set({ dim: v / 100 })}
                  />
                </>
              )}
            </>
          )}
          <Choice
            label="Card colour"
            options={['light', 'dark'] as const}
            value={options.card}
            onChange={(v) => v && set({ card: v })}
          />
          <Choice
            label="Circles"
            options={['planned', 'completed'] as const}
            names={{ planned: 'Planned', completed: 'Ticked when done' }}
            value={options.mode}
            onChange={(mode) => mode && set({ mode })}
          />
          <Choice
            label="Weights"
            options={['hide', 'show'] as const}
            value={options.weights ? 'show' : 'hide'}
            onChange={(v) => v && set({ weights: v === 'show' })}
          />
          {!card && (
            <>
              <Choice
                label="Handle"
                options={['hide', 'show'] as const}
                value={options.showHandle ? 'show' : 'hide'}
                onChange={(v) => v && set({ showHandle: v === 'show' })}
              />
              <CommitField
                label="Your Instagram handle"
                value={handle}
                autoCapitalize="none"
                autoCorrect={false}
                onCommit={(t) => setSetting('handle', t.trim())}
              />
            </>
          )}
        </Panel>
      </Screen>
    </View>
  );
}
