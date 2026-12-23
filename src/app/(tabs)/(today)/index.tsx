import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Hero, HeroButton } from '@/components/hero';
import { WorkoutRail } from '@/components/workout-card';
import { exerciseCount } from '@/domain/builder';
import { formatDate, localDate, weekday, WEEKDAYS, weekOf } from '@/domain/dates';
import { estimateMinutes } from '@/domain/estimate';
import { alternatingOn, dayStatus, nextPlanned, plannedOn, weekLetter } from '@/domain/schedule';
import type { Workout } from '@/domain/types';
import { useExercises, useSettings, useWorkouts } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { useActiveSession, useSessionActions, useSessions } from '@/state/session';
import { Button, Empty, Header, IconButton, ListGroup, ListRow, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

let reopened = false;

export default function TodayScreen() {
  const router = useRouter();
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
  const anchor = alternatingOn(schedule.rules, today);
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
      <View key={workout.id} style={{ gap: 12 }}>
        <Hero
          eyebrow="Today's workout"
          title={workout.name}
          facts={[
            { icon: 'flame', text: workout.focus },
            { icon: 'dumbbell', text: `${count.exercises} exercises${count.warmup ? ' + warm up' : ''}` },
            { icon: 'clock', text: `about ${estimateMinutes(workout, settings.restSeconds)} min` },
          ]}>
          {!active && <HeroButton icon="play" label={label} onPress={() => start(workout)} />}
        </Hero>
        <WorkoutRail workout={workout} exercises={exercises} />
        <Button
          icon="share"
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
    <Screen tab>
      <Header eyebrow={`${formatDate(today)}${anchor ? ` · Week ${weekLetter(anchor, today)}` : ''}`} title="Today">
        <IconButton kind="filled" icon="calendar" label="Weekly schedule" onPress={() => router.push('/schedule')} />
      </Header>
      <Panel style={styles.week}>
        {weekOf(today, settings.weekStartsOn).map((date) => {
          const ids = plannedOn(date, schedule);
          const status = dayStatus(date, today, ids, trained);
          const selected = date === today;
          const ink = selected ? '#FFFFFF' : colors.text;
          const initial = byId.get(ids[0])?.name.trim().split(/\s+/).pop()?.slice(0, 1).toUpperCase();
          return (
            <Press
              key={date}
              accessibilityRole="button"
              accessibilityLabel={`${formatDate(date)}, ${status === 'missed' ? 'not done' : status}`}
              onPress={() => router.push('/schedule')}
              style={[styles.day, selected && { backgroundColor: colors.accent }]}>
              <Text variant="small" color={selected ? '#FFFFFF' : colors.quiet}>
                {WEEKDAYS[weekday(date)].slice(0, 1)}
              </Text>
              <View
                style={[
                  styles.mark,
                  status === 'done' && { backgroundColor: selected ? '#FFFFFF' : colors.accentSoft },
                ]}>
                {status === 'done' ? (
                  <Icon name="check" color={colors.accent} size={18} />
                ) : (
                  <Text variant="number" color={status === 'planned' ? ink : selected ? '#FFFFFF' : colors.quiet}>
                    {status === 'planned' ? initial : status === 'missed' ? '–' : '·'}
                  </Text>
                )}
              </View>
              <Text variant="small" color={selected ? '#FFFFFF' : colors.quiet}>
                {Number(date.slice(8))}
              </Text>
            </Press>
          );
        })}
      </Panel>

      {active && (
        <Button kind="primary" icon="play" label={`Resume ${active.name}`} onPress={() => router.push('/session')} />
      )}
      {doneToday.length > 0 && (
        <ListGroup>
          {doneToday.map((s) => (
            <ListRow
              key={s.id}
              icon="check"
              title={`${s.name} done today`}
              detail="See what you lifted"
              onPress={() => router.push(`/history/${s.id}`)}
            />
          ))}
        </ListGroup>
      )}

      {planned.map((w) => card(w, doneToday.some((s) => s.workoutId === w.id) ? 'Start again' : 'Start workout'))}

      {planned.length === 0 &&
        (next && offer ? (
          <View style={{ gap: 12 }}>
            <SectionTitle title="Rest day" note={`Next up: ${offer.name} on ${formatDate(next.date)}.`} />
            {offer.groups.length > 0 && !active && (
              <Button icon="play" label="Train anyway" onPress={() => start(offer)} />
            )}
            <WorkoutRail workout={offer} exercises={exercises} />
          </View>
        ) : (
          <Empty
            icon="calendar"
            title="Nothing scheduled"
            text={
              usable.length
                ? 'Set up your week, or start a workout now.'
                : 'Build a workout in the Workouts tab, then give it a day.'
            }>
            {!active && usable.map((w) => <Button key={w.id} label={`Start ${w.name}`} onPress={() => start(w)} />)}
            <Button kind="primary" label="Plan your week" onPress={() => router.push('/schedule')} />
          </Empty>
        ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 2, padding: 6 },
  day: { flex: 1, minHeight: 84, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4 },
  mark: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
