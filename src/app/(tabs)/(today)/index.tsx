import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Cover, CoverButton, coverMuscles, coverOf } from '@/components/cover';
import { CoachCard } from '@/components/coach-card';
import { TodayTiles } from '@/components/today-tiles';
import { WeekGoal } from '@/components/week-goal';
import { WorkoutRail } from '@/components/workout-card';
import { exerciseCount } from '@/domain/builder';
import { formatDate, weekday, WEEKDAYS, weekOf } from '@/domain/dates';
import { estimateMinutes } from '@/domain/estimate';
import { alternatingOn, dayStatus, nextPlanned, plannedOn, weekLetter } from '@/domain/schedule';
import type { Workout } from '@/domain/types';
import { useExercises, useSettings, useWorkouts } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { useActiveSession, useSessionActions, useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Button, Empty, Header, IconButton, ListGroup, ListRow, Screen, SectionTitle } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

let reopened = false;

export default function TodayScreen() {
  const router = useRouter();
  const today = useToday();
  const path = usePathname();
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
    // A widget or shortcut may already have opened it.
    if (active && path === '/') router.push('/session');
  }, [active, router, path]);

  if (!workouts || !exercises || !settings || !schedule || !sessions || active === undefined) return null;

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
        <Cover
          cover={coverOf(workout)}
          muscles={coverMuscles(workout, exercises)}
          eyebrow="Today's workout"
          title={workout.name}
          facts={[
            { icon: 'flame', text: workout.focus },
            { icon: 'dumbbell', text: `${count.exercises} exercises${count.warmup ? ' + warm up' : ''}` },
            { icon: 'clock', text: `about ${estimateMinutes(workout, settings.restSeconds)} min` },
          ]}>
          {!active && <CoverButton icon="play" label={label} onPress={() => start(workout)} />}
        </Cover>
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
      <View style={styles.week}>
        {weekOf(today, settings.weekStartsOn).map((date) => {
          const ids = plannedOn(date, schedule);
          const status = dayStatus(date, today, ids, trained);
          const now = date === today;
          const name = byId.get(ids[0])?.name.trim() ?? '';
          const initial = name.split(/\s+/).pop()?.slice(0, 1).toUpperCase();
          const done = status === 'done';
          return (
            <Press
              key={date}
              accessibilityRole="button"
              accessibilityLabel={`${formatDate(date)}, ${status === 'missed' ? 'not done' : status}${name && !done ? `, ${name}` : ''}`}
              onPress={() => router.push('/schedule')}
              style={[styles.day, now && { backgroundColor: colors.panel }]}>
              <Text variant="small" color={now ? colors.text : colors.quiet}>
                {WEEKDAYS[weekday(date)].slice(0, 1)}
              </Text>
              <View
                style={[
                  styles.mark,
                  { backgroundColor: done ? colors.accent : colors.control },
                  status === 'planned' && {
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderColor: colors.accent,
                  },
                ]}>
                {done ? (
                  <Icon name="check" color="#FFFFFF" size={18} />
                ) : (
                  <Text variant="label" color={status === 'planned' ? colors.text : colors.quiet}>
                    {status === 'planned' ? initial : status === 'missed' ? '–' : ''}
                  </Text>
                )}
              </View>
              <Text variant="small" color={now ? colors.text : colors.quiet}>
                {Number(date.slice(8))}
              </Text>
            </Press>
          );
        })}
      </View>

      <CoachCard sessions={sessions} settings={settings} />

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
            {!active &&
              usable.slice(0, 4).map((w) => <Button key={w.id} label={`Start ${w.name}`} onPress={() => start(w)} />)}
            {!active && <Button icon="bolt" label="Quick start" onPress={() => router.push('/coach/quick')} />}
            <Button kind="primary" label="Plan your week" onPress={() => router.push('/schedule')} />
          </Empty>
        ))}

      <TodayTiles settings={settings} trains={planned.length > 0} />

      {sessions.length > 0 && <WeekGoal sessions={sessions} settings={settings} schedule={schedule} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 2 },
  day: { flex: 1, minHeight: 88, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4 },
  mark: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
