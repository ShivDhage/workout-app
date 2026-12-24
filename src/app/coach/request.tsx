import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Cover, coverMuscles } from '@/components/cover';
import { estimateMinutes } from '@/domain/estimate';
import { muscleNames } from '@/domain/muscles';
import { assemble, candidates, choose, readRequest, requestName } from '@/domain/request';
import { summariseSets } from '@/domain/summary';
import type { Workout } from '@/domain/types';
import { listen } from '@/platform/voice';
import { pickWithAi, useAi } from '@/state/ai';
import { newId, useExercises, useLibrary, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useActiveSession, useSessionActions, useSessions } from '@/state/session';
import { Button, Chip, Field, ListGroup, ListRow, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

const IDEAS = [
  '35 mins, dumbbells only, shoulders sore',
  'Heavy legs, one hour',
  '20 minutes, bodyweight',
  'Back and biceps',
];

export default function RequestScreen() {
  const router = useRouter();
  const library = useLibrary();
  const exercises = useExercises();
  const settings = useSettings();
  const sessions = useSessions();
  const workouts = useWorkouts();
  const active = useActiveSession();
  const actions = useWorkoutActions();
  const start = useSessionActions().start;
  const ai = useAi();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<{ workout: Workout; byAi: boolean; about: string } | null>(null);
  const [listening, setListening] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  if (!library || !exercises || !settings || !sessions || !workouts || active === undefined) return null;

  const build = async (words: string) => {
    setMessage('');
    setDraft(null);
    const request = readRequest(words, { equipment: settings.gym?.equipment, goal: settings.profile?.goal });
    const pool = candidates(library, request, words);
    const spared = request.limits.filter((l) => !(request.avoid as string[]).includes(l));
    setBusy(true);
    let picks = null;
    if (ai?.text) {
      try {
        picks = await pickWithAi(words, request, pool);
      } catch {
        // The rules below give a workout either way.
      }
    }
    const recent = new Set(sessions.slice(0, 2).flatMap((s) => s.exercises.map((e) => e.exerciseId)));
    const workout = assemble(picks ?? choose(pool, request, recent), request, requestName(request), newId);
    setBusy(false);
    if (!workout) return setMessage('Nothing in the library fits that. Allow more equipment or another muscle.');
    setDraft({
      workout: { ...workout, sortOrder: Math.max(0, ...workouts.map((w) => w.sortOrder)) + 1 },
      byAi: !!picks,
      about: [
        // Said plainly, so a misread request is not taken for an answer.
        request.understood ? null : 'nothing recognised, so this is a general workout',
        `${request.minutes} min`,
        request.focus.length ? muscleNames(request.focus) : 'whole body',
        request.avoid.length ? `not ${muscleNames(request.avoid).toLowerCase()}` : null,
        spared.length ? `easy on ${spared.join(' and ')}` : null,
        request.equipment.length > 4
          ? request.without.length
            ? null
            : 'any equipment'
          : request.equipment.map((e) => (e === 'body only' ? 'body weight' : e)).join(', '),
        request.without.length ? `no ${request.without.join(' or ')}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  };
  const speak = () => {
    if (listening) return stop.current?.();
    let heard = '';
    setListening(true);
    stop.current = listen({
      onText: (t) => {
        heard = t;
        setText(t);
      },
      onEnd: (problem) => {
        setListening(false);
        if (problem) setMessage(problem);
        else if (heard) build(heard);
      },
    });
  };
  const workout = draft?.workout;
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Panel>
        <Field
          label="What do you want to train?"
          placeholder={IDEAS[0]}
          multiline
          style={{ minHeight: 76, textAlignVertical: 'top', paddingTop: 12 }}
          value={text}
          onChangeText={setText}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button grow raised icon="mic" label={listening ? 'Stop' : 'Say it'} onPress={speak} />
          <Button
            grow
            kind="primary"
            icon="bolt"
            label={busy ? 'Building…' : draft ? 'Build again' : 'Build it'}
            disabled={busy || !text.trim()}
            onPress={() => build(text)}
          />
        </View>
        {!draft && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {IDEAS.map((idea) => (
              <Chip
                key={idea}
                label={idea}
                selected={false}
                onPress={() => {
                  setText(idea);
                  build(idea);
                }}
              />
            ))}
          </View>
        )}
        {!!message && <Text>{message}</Text>}
      </Panel>
      {draft && workout && (
        <>
          <Cover
            cover={workout.sortOrder}
            muscles={coverMuscles(workout, exercises)}
            title={workout.name}
            facts={[
              { icon: 'dumbbell', text: `${workout.groups.length} exercises` },
              { icon: 'clock', text: `about ${estimateMinutes(workout)} min` },
            ]}
          />
          <Text variant="small" quiet>
            Read as: {draft.about}
          </Text>
          <ListGroup>
            {workout.groups.map((g) => {
              const item = g.exercises[0];
              const name = exercises.get(item.exerciseId)?.name ?? '';
              return (
                <ListRow
                  key={g.id}
                  title={name}
                  detail={summariseSets(item)}
                  onPress={() => router.push(`/exercises/${item.exerciseId}`)}
                  action={{
                    icon: 'trash',
                    label: `Remove ${name}`,
                    onPress: () =>
                      workout.groups.length > 1 &&
                      setDraft({
                        ...draft,
                        workout: { ...workout, groups: workout.groups.filter((x) => x.id !== g.id) },
                      }),
                  }}
                />
              );
            })}
          </ListGroup>
          {!active && (
            <Button
              kind="primary"
              icon="play"
              label="Start now"
              onPress={async () => {
                await start(workout, true);
                router.replace('/session');
              }}
            />
          )}
          <Button
            icon="plus"
            label="Save and edit"
            onPress={async () => {
              await actions.save(workout);
              router.replace(`/edit-workout/${workout.id}`);
            }}
          />
        </>
      )}
      <Text variant="small" quiet>
        {draft?.byAi || ai?.text
          ? 'Chosen on your phone by its own model, only from your exercise library. Nothing is sent anywhere.'
          : 'Chosen by rules from your exercise library. In the installed app, an iPhone with Apple Intelligence chooses with its own model.'}
      </Text>
    </Screen>
  );
}
