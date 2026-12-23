import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { listExercises } from '@/db/exercises';
import { lastSets, saveSession } from '@/db/sessions';
import { isDateKey, localDate } from '@/domain/dates';
import { buildSession } from '@/domain/session';
import type { Workout } from '@/domain/types';
import { useWorkouts } from '@/state/data';
import { readPrefs } from '@/state/session';
import { useStore } from '@/state/store';
import { Field, ListGroup, ListRow, Screen, SectionTitle } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function AddPastScreen() {
  const router = useRouter();
  const workouts = useWorkouts();
  const { write } = useStore();
  const [date, setDate] = useState(localDate);
  const [time, setTime] = useState('18:00');
  const startedAt = new Date(`${date}T${time.padStart(5, '0')}:00`);
  const valid =
    isDateKey(date) && /^\d{1,2}:\d{2}$/.test(time) && !Number.isNaN(startedAt.getTime()) && startedAt <= new Date();

  const add = async (workout: Workout) => {
    let id = '';
    await write(async (db) => {
      const ids = workout.groups.flatMap((g) => g.exercises.map((e) => e.exerciseId));
      const exercises = new Map((await listExercises(db, true)).map((e) => [e.id, e]));
      const built = buildSession(
        workout,
        exercises,
        await lastSets(db, ids),
        await readPrefs(db),
        randomUUID,
        startedAt,
      );
      // Everything starts ticked: it is quicker to remove what you skipped.
      const done = built.exercises.map((e) => ({
        ...e,
        status: 'done' as const,
        sets: e.sets.map((s) => ({ ...s, completedAt: startedAt.toISOString() })),
      }));
      await saveSession(db, {
        ...built,
        status: 'finished',
        localDate: date,
        currentId: null,
        exercises: done,
        endedAt: new Date(startedAt.getTime() + 3600_000).toISOString(),
      });
      id = built.id;
    });
    router.dismissTo('/history');
    router.push({ pathname: '/history/[id]', params: { id, edit: '1' } });
  };

  return (
    <Screen>
      <Field label="Date (year-month-day)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
      <Field label="Start time (24 hour)" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
      {!valid && <Text quiet>Enter a date and time that have already happened.</Text>}
      <SectionTitle title="Which workout?" />
      {valid && workouts?.some((w) => w.groups.length > 0) && (
        <ListGroup>
          {workouts
            .filter((w) => w.groups.length > 0)
            .map((w) => (
              <ListRow key={w.id} icon="dumbbell" title={w.name} detail={w.focus} onPress={() => add(w)} />
            ))}
        </ListGroup>
      )}
      {workouts && !workouts.some((w) => w.groups.length > 0) && <Text quiet>Build a workout first.</Text>}
    </Screen>
  );
}
