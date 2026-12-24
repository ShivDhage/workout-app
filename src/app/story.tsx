import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';

import { BACKGROUNDS, StoryCanvas, StoryCard } from '@/components/story-canvas';
import { readSettings } from '@/db/settings';
import { weekday, WEEKDAYS } from '@/domain/dates';
import { cardHeight, layoutStory, rowsFromSession, rowsFromWorkout, STORY } from '@/domain/story';
import { storeStoryPhoto, storyPhotoUri } from '@/platform/files';
import { capture, instagramAvailable, saveImages, shareImage, shareToInstagram } from '@/platform/story-export';
import { useExercises, usePatchSetting, useSetSetting, useWorkouts } from '@/state/data';
import { useSession } from '@/state/session';
import { useQuery } from '@/state/store';
import { useToday } from '@/state/today';
import { Button, CommitField, Panel, Screen, Segmented, Stepper, SwitchRow } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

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
  const today = useToday();
  const { workoutId, sessionId } = useLocalSearchParams<{ workoutId?: string; sessionId?: string }>();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const session = useSession(sessionId ?? '');
  const raw = useQuery('settings', readSettings);
  const setSetting = useSetSetting();
  const patchSetting = usePatchSetting();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const shots = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const [page, setPage] = useState(0);
  const [chosenMode, setMode] = useState<Options['mode'] | null>(null);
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
  // Ticks come from what was logged, so they are offered only for a logged workout. A finished one
  // starts with them. The choice is not saved, or it would carry over to tomorrow's plan.
  const options: Options = {
    ...DEFAULTS,
    ...saved,
    mode: session ? (chosenMode ?? (session.status === 'finished' ? 'completed' : 'planned')) : 'planned',
  };
  const set = (patch: Partial<Options>) => {
    setMessage('');
    patchSetting('story_options', patch);
  };

  const rows = session ? rowsFromSession(session) : rowsFromWorkout(workout!, exercises);
  const { pages, density } = layoutStory(rows);
  const current = Math.min(page, pages.length - 1);
  const date = session?.localDate ?? today;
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

  const heading = (index: number) => ({
    day: WEEKDAYS[weekday(date)],
    title: name,
    subtitle: pages.length > 1 ? `${subtitle} · ${index + 1} of ${pages.length}` : subtitle,
    handle: options.showHandle && handle ? `@${handle}` : '',
    background: options.background,
  });

  const canvas = (index: number, scale: number, onPhotoLoad?: () => void) =>
    card ? (
      <StoryCard scale={scale} groups={pages[index]} density={density} options={options} heading={heading(index)} />
    ) : (
      <StoryCanvas
        scale={scale}
        groups={pages[index]}
        density={density}
        options={options}
        heading={heading(index)}
        photoUri={photoUri}
        dim={options.dim}
        onPhotoLoad={onPhotoLoad}
      />
    );

  const exportPage = (index: number) =>
    capture(
      { current: shots.current[index] ?? null },
      card ? STORY.cardWidth : STORY.width,
      card ? cardHeight(pages[index], density, heading(index).handle !== '') : STORY.height,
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
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: -5000, top: 0 }}>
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
        {/* A dark stage, so the image reads as the thing you are about to post. */}
        <View style={[stage.box, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <View style={{ borderRadius: 16, overflow: 'hidden' }}>{canvas(current, previewScale)}</View>
        </View>
        {pages.length > 1 && (
          <Segmented
            label="Image"
            options={pages.map((_, i) => String(i + 1))}
            value={String(current + 1)}
            onChange={(v) => setPage(Number(v) - 1)}
          />
        )}
        {instagram && (
          <Button
            kind="primary"
            icon="share"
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
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            grow
            kind={instagram ? 'secondary' : 'primary'}
            icon="download"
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
            icon="more"
            label="More"
            disabled={busy || !ready}
            onPress={() =>
              run(async () => {
                await shareImage(await exportPage(current));
                return '';
              })
            }
          />
        </View>
        {message !== '' && <Text accessibilityLiveRegion="polite">{message}</Text>}

        <Panel>
          <Segmented
            label="Format"
            options={['full', 'card'] as const}
            names={{ full: 'Full story', card: 'Card only (sticker)' }}
            value={options.format}
            onChange={(format) => set({ format })}
          />
          <>
            <Text variant="label" quiet>
              {card ? 'Colour' : 'Background'}
            </Text>
            <View style={stage.swatches}>
              {BACKGROUNDS.map((b, i) => {
                const picked = !options.usePhoto && options.background === i;
                return (
                  <Press
                    key={b.name}
                    accessibilityRole="button"
                    accessibilityLabel={b.name}
                    accessibilityState={{ selected: picked }}
                    onPress={() => set({ usePhoto: false, background: i })}
                    style={[stage.ring, picked && { borderColor: colors.text }]}>
                    <View style={[stage.swatch, { backgroundColor: b.from }]}>
                      <View style={[stage.glow, { backgroundColor: b.glow }]} />
                    </View>
                  </Press>
                );
              })}
              {!card && (
                <Press
                  accessibilityRole="button"
                  accessibilityLabel="My photo"
                  accessibilityState={{ selected: options.usePhoto }}
                  onPress={() => (raw.story_photo ? set({ usePhoto: true }) : pickPhoto())}
                  style={[stage.ring, options.usePhoto && { borderColor: colors.text }]}>
                  <View style={[stage.swatch, stage.photo, { backgroundColor: colors.control }]}>
                    <Icon name="image" color={colors.text} size={20} />
                  </View>
                </Press>
              )}
            </View>
            {!card && options.usePhoto && (
              <>
                <Button icon="image" label="Choose another photo" onPress={pickPhoto} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text variant="name" style={{ flex: 1 }}>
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
                </View>
              </>
            )}
          </>
          <Segmented
            label="Card colour"
            options={['light', 'dark'] as const}
            value={options.card}
            onChange={(v) => set({ card: v })}
          />
          {session && (
            <Segmented
              label="Card"
              options={['planned', 'completed'] as const}
              names={{ planned: 'Today’s workout', completed: 'Workout done' }}
              value={options.mode}
              onChange={setMode}
            />
          )}
          <SwitchRow label="Show weights" value={options.weights} onChange={(weights) => set({ weights })} />
          <>
            <SwitchRow
              label="Show my handle"
              value={options.showHandle}
              onChange={(showHandle) => set({ showHandle })}
            />
            {options.showHandle && (
              <CommitField
                label="Your Instagram handle"
                value={handle}
                autoCapitalize="none"
                autoCorrect={false}
                onCommit={(t) => setSetting('handle', t.trim())}
              />
            )}
          </>
        </Panel>
      </Screen>
    </View>
  );
}

const stage = StyleSheet.create({
  box: { alignItems: 'center', padding: 16, borderRadius: 28, borderCurve: 'continuous', borderWidth: 1 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ring: { padding: 3, borderRadius: 28, borderWidth: 2, borderColor: 'transparent' },
  swatch: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  glow: { position: 'absolute', width: 28, height: 28, borderRadius: 14, right: -6, top: -6, opacity: 0.85 },
  photo: { alignItems: 'center', justifyContent: 'center' },
});
