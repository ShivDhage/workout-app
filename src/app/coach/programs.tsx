import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { addDays, formatDate, WEEKDAYS } from '@/domain/dates';
import type { ProgramWeek } from '@/domain/diary';
import { KIT_NAMES, PROGRAMS, programWeeks, TEMPLATES } from '@/domain/templates';
import { confirm } from '@/platform/confirm';
import { useSettings } from '@/state/data';
import { useActiveRun, usePrograms } from '@/state/program';
import { useSchedule } from '@/state/schedule';
import { Button, ListGroup, ListRow, Panel, Screen, SectionTitle, Segmented } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const LENGTHS = ['4', '6', '8', '12'] as const;

function Weeks({ weeks, current }: { weeks: ProgramWeek[]; current: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Week ${current + 1} of ${weeks.length}`}
      style={{ flexDirection: 'row', gap: 4, alignItems: 'flex-end', height: 64 }}>
      {weeks.map((w, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
          <View
            style={{
              alignSelf: 'stretch',
              height: w.kind === 'deload' ? 16 : 14 + ((w.effort ?? 7) - 5) * 7,
              borderRadius: 4,
              backgroundColor: i === current ? colors.data.effort : i < current ? colors.data.time : colors.raised,
            }}
          />
          <Text variant="small" quiet={i !== current} style={{ fontSize: 11 }}>
            {i + 1}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function ProgramsScreen() {
  const router = useRouter();
  const settings = useSettings();
  const active = useActiveRun();
  const schedule = useSchedule();
  const programs = usePrograms();
  const [length, setLength] = useState<(typeof LENGTHS)[number]>('6');
  if (!settings || active === undefined || !schedule || !programs.ready) return null;
  const weeks = programWeeks(Number(length));
  const days = (p: (typeof PROGRAMS)[number]) =>
    p.days.map(([d, id]) => `${WEEKDAYS[d].slice(0, 3)} ${TEMPLATES.find((t) => t.id === id)!.name}`).join(', ');

  return (
    <Screen>
      {active && (
        <Panel>
          <View>
            <Text variant="heading">{active.run.name}</Text>
            <Text quiet>
              Week {active.index + 1} of {active.run.weeks.length}, until{' '}
              {formatDate(addDays(active.run.startsOn, active.run.weeks.length * 7 - 1))}
            </Text>
          </View>
          <Weeks weeks={active.run.weeks} current={active.index} />
          <Text>
            {active.week.kind === 'deload'
              ? 'A lighter week: about 40% fewer sets at the same weights, stopping well short of your limit.'
              : `Aim for an effort of about ${active.week.effort} out of 10, so ${10 - (active.week.effort ?? 8)} reps left in the tank.`}
          </Text>
          <Button kind="danger" label="End it" onPress={() => programs.stop(active.run)} />
        </Panel>
      )}
      <Button
        icon="target"
        label="Answer a few questions and get a match"
        onPress={() => router.push('/coach/setup')}
      />
      <SectionTitle title="Length" note="Effort climbs each week. The last week is lighter, so you come back fresh." />
      <Segmented
        hideLabel
        label="Weeks"
        options={LENGTHS}
        names={{ '4': '4 wk', '6': '6 wk', '8': '8 wk', '12': '12 wk' }}
        value={length}
        onChange={setLength}
      />
      <SectionTitle title="Use your own workouts" />
      <Panel>
        <Text quiet>Your weekly schedule stays as it is. The program sets how hard each week is.</Text>
        <Button
          kind="primary"
          label={`Run my schedule for ${length} weeks`}
          disabled={schedule.rules.length === 0}
          onPress={() => programs.start(`My plan, ${length} weeks`, weeks)}
        />
        {schedule.rules.length === 0 && (
          <Text variant="small" quiet>
            Give your workouts a day in the weekly schedule first.
          </Text>
        )}
      </Panel>
      <SectionTitle title="Ready-made" />
      <ListGroup>
        {PROGRAMS.map((p) => (
          <ListRow
            key={p.id}
            icon="layers"
            title={p.name}
            detail={`${KIT_NAMES[p.kit]} · ${days(p)}`}
            onPress={() =>
              confirm(
                `Start ${p.name}?`,
                'Its workouts are added and take over your weekly schedule. Your own workouts stay, and you can undo this.',
                'Start',
                async () => {
                  await programs.start(p.name, weeks, p, settings.profile);
                  router.dismissTo('/');
                },
              )
            }
          />
        ))}
      </ListGroup>
    </Screen>
  );
}
