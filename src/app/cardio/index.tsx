import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BarChart } from '@/components/charts';
import { ACTIVITY_NAMES, activitySummary, distanceUnit, formatDistance, MACHINES, OUTDOOR } from '@/domain/activity';
import { addDays, formatDate, weekOf } from '@/domain/dates';
import type { ActivityKind } from '@/domain/diary';
import { useSettings } from '@/state/data';
import { useLiveActivity } from '@/state/activity';
import { useEntries } from '@/state/diary';
import { useToday } from '@/state/today';
import { Button, ListGroup, ListRow, Panel, Screen, SectionTitle, Stats } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function CardioScreen() {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettings();
  const all = useEntries('activities');
  const live = useLiveActivity();
  const [message, setMessage] = useState('');
  if (!settings || !all) return null;
  const unit = distanceUnit(settings.unit);
  const weeks = Array.from({ length: 8 }, (_, i) => weekOf(addDays(today, (i - 7) * 7), settings.weekStartsOn));
  const inWeek = (days: string[]) => all.filter((a) => days.includes(a.localDate));
  const now = inWeek(weeks[7]);
  const go = async (kind: ActivityKind) => {
    setMessage('');
    const problem = await live.start(kind);
    if (problem) setMessage(problem);
    else router.push('/cardio/live');
  };
  return (
    <Screen>
      {live.current ? (
        <Button
          kind="primary"
          icon="run"
          label={`Back to your ${ACTIVITY_NAMES[live.current.kind].toLowerCase()}`}
          onPress={() => router.push('/cardio/live')}
        />
      ) : (
        <>
          {live.left && (
            <Panel>
              <Text variant="heading">Unfinished {ACTIVITY_NAMES[live.left.kind].toLowerCase()}</Text>
              <Text quiet>The app closed while it was recording. Nothing up to then is lost.</Text>
              <Button
                kind="primary"
                label="Open it"
                onPress={() => {
                  live.recover(live.left!);
                  router.push('/cardio/live');
                }}
              />
            </Panel>
          )}
          <SectionTitle title="Go outside" note="Records your route, distance and pace with GPS." />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {OUTDOOR.map((k) => (
              <View key={k} style={{ flexGrow: 1, flexBasis: '45%' }}>
                <Button
                  kind={k === 'run' ? 'primary' : undefined}
                  icon="run"
                  label={ACTIVITY_NAMES[k]}
                  onPress={() => go(k)}
                />
              </View>
            ))}
          </View>
          {!!message && <Text>{message}</Text>}
        </>
      )}
      <SectionTitle title="Machines" note="Type in what the display says." />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {MACHINES.map((k) => (
          <Button
            key={k}
            label={ACTIVITY_NAMES[k]}
            onPress={() => router.push({ pathname: '/cardio/log', params: { kind: k } })}
          />
        ))}
      </View>
      {all.length > 0 && (
        <>
          <SectionTitle title="This week" />
          <Stats
            items={[
              { label: 'sessions', value: String(now.length) },
              { label: 'minutes', value: String(Math.round(now.reduce((s, a) => s + a.seconds, 0) / 60)) },
              {
                label: 'distance',
                value: formatDistance(
                  now.reduce((s, a) => s + (a.distanceM ?? 0), 0),
                  unit,
                ),
              },
            ]}
          />
          <Panel>
            <Text variant="heading">Minutes a week</Text>
            <BarChart
              colour={colors.data.time}
              format={(n) => `${n} min`}
              bars={weeks.map((days) => ({
                key: days[0],
                label: String(Number(days[0].slice(8))),
                title: `Week of ${formatDate(days[0])}`,
                value: Math.round(inWeek(days).reduce((s, a) => s + a.seconds, 0) / 60),
              }))}
            />
          </Panel>
          <SectionTitle title="Log" />
          <ListGroup>
            {all.slice(0, 60).map((a) => (
              <ListRow
                key={a.id}
                icon={OUTDOOR.includes(a.kind) ? 'run' : 'heart'}
                tint={colors.data.time}
                title={ACTIVITY_NAMES[a.kind]}
                detail={`${formatDate(a.localDate)} · ${activitySummary(a, unit)}`}
                onPress={() => router.push(`/cardio/${a.id}`)}
              />
            ))}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}
