import { useState } from 'react';
import { View } from 'react-native';

import { formatDate, weekOf, WEEKDAYS } from '@/domain/dates';
import {
  addToDay,
  alternatingOn,
  moveDay,
  plannedOn,
  setAlternating,
  setThisWeek,
  setWeekday,
  skipOnDay,
  weekdayWorkouts,
  weekLetter,
  type Rule,
  type WeekLetter,
} from '@/domain/schedule';
import { showMenu } from '@/platform/menu';
import { useSetSetting, useSettings, useWorkouts } from '@/state/data';
import { newScheduleId, useSchedule, useScheduleChange } from '@/state/schedule';
import { useQuery } from '@/state/store';
import { useToday } from '@/state/today';
import { readSettings } from '@/db/settings';
import {
  Button,
  Chip,
  Empty,
  IconButton,
  ListGroup,
  Panel,
  Screen,
  SectionTitle,
  Segmented,
  Stepper,
  styles,
  SwitchRow,
} from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';

export default function ScheduleScreen() {
  const today = useToday();
  const workouts = useWorkouts();
  const schedule = useSchedule();
  const settings = useSettings();
  const raw = useQuery('settings', readSettings);
  const change = useScheduleChange();
  const showToast = useToast();
  const setSetting = useSetSetting();
  // Which of the two weeks the chips below change.
  const [editing, setEditing] = useState<WeekLetter | null>(null);
  if (!workouts || !schedule || !settings || !raw) return null;

  const live = workouts.filter((w) => !w.archivedAt);
  const name = (id: string) => workouts.find((w) => w.id === id)?.name ?? 'Workout';
  const week = weekOf(today, settings.weekStartsOn);
  const days = week.map((_, i) => (i + settings.weekStartsOn) % 7);
  const [hour, minute] = (raw.reminder_time || '07:00').split(':').map(Number);
  const reminderOn = !!raw.reminder_time;
  const setReminder = (h: number, m: number) =>
    setSetting('reminder_time', `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);

  const anchor = alternatingOn(schedule.rules, today);
  const thisWeek = anchor ? weekLetter(anchor, today) : null;
  const shown = anchor ? (editing ?? thisWeek) : null;
  const setRules = (rules: Rule[], message: string) => change(schedule, { ...schedule, rules }, message);

  const toggle = (day: number, id: string) => {
    const current = weekdayWorkouts(schedule.rules, day, today, shown);
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setRules(
      setWeekday(schedule.rules, day, next, today, newScheduleId, shown, anchor),
      `Updated ${WEEKDAYS[day]}s${shown ? `, week ${shown}` : ''}`,
    );
  };

  const dayMenu = (date: string, id: string) =>
    showMenu(`${name(id)}, ${formatDate(date)}`, [
      {
        label: 'Move to another day',
        onPress: () =>
          showMenu(
            'Move to',
            week
              .filter((d) => d !== date)
              .map((to) => ({
                label: formatDate(to),
                onPress: () =>
                  change(
                    schedule,
                    { ...schedule, overrides: moveDay(schedule.overrides, date, to, id, newScheduleId) },
                    `Moved to ${formatDate(to)}`,
                  ),
              })),
          ),
      },
      {
        label: 'Skip this week',
        destructive: true,
        onPress: () =>
          change(
            schedule,
            { ...schedule, overrides: skipOnDay(schedule.overrides, date, id, newScheduleId) },
            'Skipped for this week',
          ),
      },
    ]);

  return (
    <Screen>
      {live.length === 0 && <Empty icon="dumbbell" title="No workouts yet" text="Build a workout first." />}
      <Panel>
        <Segmented
          label="Repeats"
          options={['every', 'ab'] as const}
          names={{ every: 'Every week', ab: 'A and B weeks' }}
          value={anchor ? 'ab' : 'every'}
          onChange={(v) => {
            if ((v === 'ab') === !!anchor) return;
            if (v === 'ab' && schedule.rules.every((r) => r.endsOn !== null)) {
              showToast({ message: 'Give a day a workout first, then switch to A and B weeks.' });
              return;
            }
            setEditing(null);
            setRules(
              setAlternating(schedule.rules, v === 'ab' ? week[0] : null, today, newScheduleId),
              v === 'ab' ? 'Alternating weeks. This is week A.' : 'Same plan every week. Kept week A.',
            );
          }}
        />
        {anchor && (
          <>
            <Segmented
              label="This week is"
              options={['A', 'B'] as const}
              value={thisWeek!}
              onChange={(letter) => {
                if (letter === thisWeek) return;
                setEditing(null);
                setRules(
                  setThisWeek(schedule.rules, letter, week[0], today, newScheduleId),
                  `This week is now week ${letter}`,
                );
              }}
            />
            <Segmented
              label="Editing"
              options={['A', 'B'] as const}
              names={{ A: 'Week A', B: 'Week B' }}
              value={shown!}
              onChange={setEditing}
            />
          </>
        )}
      </Panel>

      <SectionTitle title={shown ? `Week ${shown}` : 'Every week'} />
      <ListGroup>
        {days.map((day) => (
          <View key={day} style={{ padding: 14, gap: 10 }}>
            <Text variant="name">{WEEKDAYS[day]}</Text>
            <View style={styles.wrap}>
              {live.map((w) => (
                <Chip
                  key={w.id}
                  label={w.name}
                  selected={weekdayWorkouts(schedule.rules, day, today, shown).includes(w.id)}
                  onPress={() => toggle(day, w.id)}
                />
              ))}
              {live.length === 0 && <Text quiet>Rest</Text>}
            </View>
          </View>
        ))}
      </ListGroup>

      <SectionTitle title="This week only" note="Move, skip or add a workout without changing the repeating plan." />
      <ListGroup>
        {week.map((date) => (
          <View
            key={date}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 14 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text variant="name">{formatDate(date)}</Text>
              {plannedOn(date, schedule).length === 0 && (
                <Text variant="small" quiet>
                  Rest
                </Text>
              )}
              {plannedOn(date, schedule).map((id) => (
                <Button key={id} icon="edit" label={`${name(id)} · Change`} onPress={() => dayMenu(date, id)} />
              ))}
            </View>
            <IconButton
              kind="filled"
              icon="plus"
              label={`Add on ${formatDate(date)}`}
              disabled={live.length === 0}
              onPress={() =>
                showMenu(
                  `Add on ${formatDate(date)}`,
                  live.map((w) => ({
                    label: w.name,
                    onPress: () =>
                      change(
                        schedule,
                        { ...schedule, overrides: addToDay(schedule.overrides, date, w.id, newScheduleId) },
                        `Added ${w.name}`,
                      ),
                  })),
                )
              }
            />
          </View>
        ))}
      </ListGroup>

      <SectionTitle title="Options" />
      <Panel>
        <Segmented
          label="Week starts on"
          options={['monday', 'sunday'] as const}
          value={settings.weekStartsOn === 1 ? 'monday' : 'sunday'}
          onChange={(v) => setSetting('week_starts_on', v === 'monday' ? '1' : '0')}
        />
        <SwitchRow
          label="Reminder on training days"
          value={reminderOn}
          onChange={(on) => (on ? setReminder(hour, minute) : setSetting('reminder_time', ''))}
        />
        {reminderOn && (
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
            <Stepper
              label="hour"
              value={hour}
              display={String(hour).padStart(2, '0')}
              max={23}
              onChange={(h) => setReminder(h, minute)}
            />
            <Stepper
              label="minute"
              value={minute}
              display={String(minute).padStart(2, '0')}
              step={5}
              max={55}
              onChange={(m) => setReminder(hour, m)}
            />
          </View>
        )}
      </Panel>
    </Screen>
  );
}
