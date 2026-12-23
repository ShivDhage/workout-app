import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WorkoutRail } from '@/components/workout-card';
import { exerciseCount } from '@/domain/builder';
import { formatDate, localDate, weekday, WEEKDAYS, weekOf } from '@/domain/dates';
import { estimateMinutes } from '@/domain/estimate';
import { dayStatus, nextPlanned, plannedOn } from '@/domain/schedule';
import type { Workout } from '@/domain/types';
import { useExercises, useSettings, useWorkouts } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { useActiveSession, useSessionActions, useSessions } from '@/state/session';
import { Button, Screen } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

let reopened = false;

export default function TodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const settings = useSettings();
  const schedule = useSchedule();
  const sessions = useSessions();
  const active = useActiveSession();
  const actions = useSessionActions();

  // A workout that was running when the app closed comes back on screen.
  useEffect(() => {
    if (active === undefined || reopened) return;
    reopened = true;
    if (active) router.push('/session');
  }, [active, router]);

  if (!workouts || !exercises || !settings || !schedule || !sessions || active === undefined) return null;

  const today = localDate();
  const trained = new Set(sessions.map((s) => s.localDate));
  const byId = new Map(workouts.map((w) => [w.id, w]));
  const planned = plannedOn(today, schedule)
    .map((id) => byId.get(id))
    .filter((w): w is Workout => !!w);
  const next = nextPlanned(today, schedule);
  const usable = workouts.filter((w) => !w.archivedAt && w.groups.length > 0);
  const doneToday = sessions.filter((s) => s.localDate === today);

  const start = async (workout: Workout) => {
    await actions.start(workout);
    router.push('/session');
  };

  const card = (workout: Workout, label: string) => {
    const count = exerciseCount(workout);
    return (
      <View key={workout.id} style={{ gap: 10 }}>
        <View>
          <Text variant="heading">{workout.name}</Text>
          <Text variant="small" quiet>
            {[
              workout.focus,
              `${count.exercises} exercises${count.warmup ? ' + warm up' : ''}`,
              `about ${estimateMinutes(workout, settings.restSeconds)} min`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <WorkoutRail workout={workout} exercises={exercises} />
        {!active && <Button kind="primary" label={label} onPress={() => start(workout)} />}
        <Button
          label="Share today's card"
          onPress={() => {
            // Once it is done today, share what was actually lifted, ticks included.
            const done = doneToday.find((d) => d.workoutId === workout.id);
            router.push({ pathname: '/story', params: done ? { sessionId: done.id } : { workoutId: workout.id } });
          }}
        />
      </View>
    );
  };

  const offer = next?.workoutIds.map((id) => byId.get(id)).find(Boolean);

  return (
    <Screen contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 }}>
      <View>
        <Text variant="title" accessibilityRole="header">
          Today
        </Text>
        <Text quiet>{WEEKDAYS[weekday(today)]}</Text>
      </View>
      <View style={styles.week}>
        {weekOf(today, settings.weekStartsOn).map((date) => {
          const ids = plannedOn(date, schedule);
          const status = dayStatus(date, today, ids, trained);
          const selected = date === today;
          const ink = selected ? colors.background : colors.text;
          const initial = byId.get(ids[0])?.name.trim().split(/\s+/).pop()?.slice(0, 1).toUpperCase();
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={`${formatDate(date)}, ${status === 'missed' ? 'not done' : status}`}
              onPress={() => router.push('/schedule')}
              style={[styles.day, { backgroundColor: selected ? colors.text : colors.panel }]}>
              <Text variant="small" color={selected ? colors.background : colors.quiet}>
                {WEEKDAYS[weekday(date)].slice(0, 1)}
              </Text>
              {status === 'done' ? (
                <Icon name="check" color={colors.accent} size={20} />
              ) : (
                <Text variant="number" color={status === 'missed' ? colors.quiet : ink}>
                  {status === 'planned' ? initial : status === 'missed' ? '–' : '·'}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {active && <Button kind="primary" label={`Resume ${active.name}`} onPress={() => router.push('/session')} />}
      {doneToday.map((s) => (
        <Button
          key={s.id}
          icon="check"
          label={`${s.name} done today`}
          onPress={() => router.push(`/history/${s.id}`)}
        />
      ))}

      {planned.map((w) => card(w, doneToday.some((s) => s.workoutId === w.id) ? 'Start again' : 'Start workout'))}

      {planned.length === 0 && (
        <View style={{ gap: 10 }}>
          <Text variant="heading">{next ? 'Rest day' : 'Nothing scheduled'}</Text>
          {next && offer ? (
            <>
              <Text quiet>
                Next up: {offer.name} on {formatDate(next.date)}.
              </Text>
              {offer.groups.length > 0 && !active && <Button label="Train anyway" onPress={() => start(offer)} />}
              <WorkoutRail workout={offer} exercises={exercises} />
            </>
          ) : (
            <>
              <Text quiet>
                {usable.length
                  ? 'Set up your week, or start a workout now.'
                  : 'Build a workout in the Workouts tab, then give it a day.'}
              </Text>
              {!active && usable.map((w) => <Button key={w.id} label={`Start ${w.name}`} onPress={() => start(w)} />)}
            </>
          )}
        </View>
      )}
      <Button label="Weekly schedule" onPress={() => router.push('/schedule')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
