import { useState } from 'react';
import { View } from 'react-native';

import { badges, CHALLENGE_NAMES, challengeValue, type Badge } from '@/domain/awards';
import { addDays, formatDate, weekOf } from '@/domain/dates';
import { CHALLENGE_KINDS, type Challenge, type ChallengeKind } from '@/domain/diary';
import { weekGoal } from '@/domain/goal';
import { weeklyTotals, weekStreak } from '@/domain/stats';
import { fromKg, toKg } from '@/domain/units';
import { newId, useExercises, useSetSetting, useSettings } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useSchedule } from '@/state/schedule';
import { useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Button, Choice, Field, IconButton, Panel, Screen, SectionTitle, Segmented, SwitchRow } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const SUGGESTED: Record<ChallengeKind, number> = { workouts: 12, days: 12, sets: 200, volume: 100000, minutes: 600 };
const LENGTHS = ['7', '30', '90'] as const;

export default function AwardsScreen() {
  const today = useToday();
  const { colors } = useTheme();
  const settings = useSettings();
  const sessions = useSessions();
  const exercises = useExercises();
  const schedule = useSchedule();
  const challenges = useEntries('challenges');
  const setSetting = useSetSetting();
  const diary = useDiary();
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<ChallengeKind>('workouts');
  const [target, setTarget] = useState('12');
  const [length, setLength] = useState<(typeof LENGTHS)[number]>('30');
  if (!settings || !sessions || !exercises || !schedule || !challenges) return null;

  const goalOf = (start: string) => weekGoal(settings.goals, schedule, start);
  const goal = goalOf(weekOf(today, settings.weekStartsOn)[0]);
  const streak = weekStreak(sessions, today, settings.weekStartsOn, goalOf, settings.frozenWeeks);
  const all = badges(sessions, streak.best, settings.unit, (id) => exercises.get(id)?.trackRecords ?? true);
  const weeks = weeklyTotals(sessions, today, settings.weekStartsOn, 4).reverse();
  const nextWeek = addDays(weekOf(today, settings.weekStartsOn)[0], 7);
  const freeze = (start: string, on: boolean) => {
    const next = new Set(settings.frozenWeeks);
    if (on) next.add(start);
    else next.delete(start);
    setSetting('frozen_weeks', [...next].sort().join(','));
  };
  const amount = Number(target.replaceAll(',', ''));

  const start = () => {
    diary.save('challenges', {
      id: newId(),
      kind,
      target: kind === 'volume' ? toKg(amount, settings.unit) : amount,
      startsOn: today,
      endsOn: addDays(today, Number(length) - 1),
    });
    setAdding(false);
  };

  const challengeCard = (c: Challenge) => {
    const convert = (v: number) => Math.round(c.kind === 'volume' ? fromKg(v, settings.unit) : v);
    const value = convert(challengeValue(c, sessions));
    const aim = convert(c.target);
    const done = value >= aim;
    const over = today > c.endsOn;
    const left = Math.round((Date.parse(c.endsOn) - Date.parse(today)) / 86_400_000) + 1;
    const what = c.kind === 'volume' ? `${settings.unit} lifted` : CHALLENGE_NAMES[c.kind];
    return (
      <Panel key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Ring part={value / aim} size={72} width={8} colour={done ? colors.data.good : colors.data.effort}>
          {done ? (
            <Icon name="check" color={colors.text} size={26} />
          ) : (
            <Text variant="label">{Math.floor((value / aim) * 100)}%</Text>
          )}
        </Ring>
        <View style={{ flex: 1 }}>
          <Text variant="name">
            {aim.toLocaleString()} {what}
          </Text>
          <Text variant="small" quiet>
            {value.toLocaleString()} so far ·{' '}
            {done ? 'done' : over ? `ended ${formatDate(c.endsOn)}` : left === 1 ? 'last day' : `${left} days left`}
          </Text>
        </View>
        <IconButton
          icon="trash"
          label={`Delete the challenge: ${aim} ${what}`}
          onPress={() => diary.remove('challenges', c.id, 'Deleted the challenge')}
        />
      </Panel>
    );
  };

  return (
    <Screen>
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Icon name="flame" color={colors.data.days} size={48} />
        <View style={{ flex: 1 }}>
          <Text variant="title">
            {streak.current} {streak.current === 1 ? 'week' : 'weeks'}
          </Text>
          <Text variant="small" quiet>
            in a row reaching your goal, which is {goal} {goal === 1 ? 'day' : 'days'} this week. Best: {streak.best}.
          </Text>
        </View>
      </Panel>
      <SectionTitle title="Weeks off" note="A holiday or an illness does not have to end your streak." />
      <Panel>
        {[
          { start: nextWeek, title: 'Next week', detail: 'Planned time off' },
          ...weeks.map((w, i) => ({
            start: w.start,
            title: i === 0 ? 'This week' : `Week of ${formatDate(w.start)}`,
            detail: `${w.days} of ${goalOf(w.start)} days${w.days >= goalOf(w.start) ? ', goal met' : ''}`,
          })),
        ].map((w) => (
          <SwitchRow
            key={w.start}
            label={w.title}
            detail={w.detail}
            value={settings.frozenWeeks.has(w.start)}
            onChange={(on) => freeze(w.start, on)}
          />
        ))}
      </Panel>

      <SectionTitle
        title="Challenges"
        action={adding ? 'Cancel' : 'New'}
        onAction={() => setAdding(!adding)}
        note={challenges.length || adding ? undefined : 'Set yourself a target with an end date.'}
      />
      {adding && (
        <Panel>
          <Choice
            label="Count"
            options={CHALLENGE_KINDS}
            names={{ days: 'Training days', sets: 'Working sets', volume: `Weight lifted (${settings.unit})` }}
            value={kind}
            onChange={(k) => {
              if (!k) return;
              setKind(k);
              setTarget(String(k === 'volume' && settings.unit === 'kg' ? 50000 : SUGGESTED[k]));
            }}
          />
          <Field label="Target" value={target} onChangeText={setTarget} keyboardType="number-pad" />
          <Segmented
            label="Length"
            options={LENGTHS}
            names={{ '7': '1 week', '30': '30 days', '90': '90 days' }}
            value={length}
            onChange={setLength}
          />
          <Button kind="primary" label="Start today" disabled={!(amount > 0)} onPress={start} />
        </Panel>
      )}
      {challenges.map(challengeCard)}

      {(['Workouts', 'Streak', 'Total lifted', 'Records'] as const).map((group) => (
        <BadgeRow key={group} title={group} badges={all.filter((b) => b.group === group)} />
      ))}
    </Screen>
  );
}

/** Earned badges and the next one ahead. */
function BadgeRow({ title, badges: list }: { title: string; badges: Badge[] }) {
  const { colors } = useTheme();
  const icon =
    title === 'Streak' ? 'flame' : title === 'Records' ? 'trophy' : title === 'Workouts' ? 'check' : 'dumbbell';
  const ahead = list.findIndex((b) => !b.earned);
  const shown = ahead < 0 ? list : list.slice(0, ahead + 1);
  return (
    <>
      <SectionTitle title={title} note={`${list.filter((b) => b.earned).length} of ${list.length} badges`} />
      <Panel style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, columnGap: 0 }}>
        {shown.map((b) => (
          <View
            key={b.id}
            accessible
            accessibilityLabel={`${b.title}, ${b.earned ? 'earned' : `${b.value.toLocaleString()} so far`}`}
            style={{ width: '33.3%', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
            <Ring
              part={b.earned ? 1 : b.value / b.target}
              size={68}
              width={5}
              colour={b.earned ? colors.data.days : colors.quiet}>
              <Icon name={icon} color={b.earned ? colors.data.days : colors.quiet} size={28} />
            </Ring>
            <Text variant="label" style={{ textAlign: 'center' }}>
              {b.title}
            </Text>
            <Text variant="small" quiet style={{ textAlign: 'center' }}>
              {b.earned
                ? b.earnedOn
                  ? formatDate(b.earnedOn).slice(4)
                  : 'Earned'
                : `${b.value.toLocaleString()} so far`}
            </Text>
          </View>
        ))}
      </Panel>
    </>
  );
}
