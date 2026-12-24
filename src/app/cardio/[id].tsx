import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { RouteMap } from '@/components/route-map';
import {
  ACTIVITY_NAMES,
  DETAIL_NAMES,
  distanceUnit,
  formatClimb,
  formatDistance,
  formatPace,
  splits,
} from '@/domain/activity';
import { formatClock, formatDate } from '@/domain/dates';
import type { MachineDetails } from '@/domain/diary';
import { formatNumber } from '@/domain/units';
import { useSettings } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { Button, Panel, Screen, SectionTitle, Stats } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettings();
  const all = useEntries('activities');
  const diary = useDiary();
  const a = all?.find((x) => x.id === id);
  if (!settings || !a) return null;
  const unit = distanceUnit(settings.unit);
  const parts = a.route ? splits(a.route, unit) : [];
  const slowest = Math.max(1, ...parts.map((p) => p.seconds / (Number(p.label) < 1 ? Number(p.label) : 1)));
  const stats = [
    { label: 'time', value: formatClock(a.seconds) },
    a.distanceM ? { label: 'distance', value: formatDistance(a.distanceM, unit) } : null,
    formatPace(a.kind, a.seconds, a.distanceM, unit)
      ? {
          label: a.kind === 'ride' || a.kind === 'bike' ? 'speed' : 'pace',
          value: formatPace(a.kind, a.seconds, a.distanceM, unit)!,
        }
      : null,
    a.climbM != null ? { label: 'climb', value: formatClimb(a.climbM, unit) } : null,
    a.calories ? { label: 'kcal', value: String(a.calories) } : null,
    a.averageHr ? { label: 'average bpm', value: String(a.averageHr) } : null,
    ...Object.entries(a.details ?? {}).map(([k, v]) => ({
      label: DETAIL_NAMES[k as keyof MachineDetails].toLowerCase(),
      value: formatNumber(v),
    })),
  ].filter((s) => s !== null);
  return (
    <Screen>
      <View>
        <Text variant="title">{ACTIVITY_NAMES[a.kind]}</Text>
        <Text quiet>{formatDate(a.localDate, true)}</Text>
      </View>
      {a.route && <RouteMap route={a.route} height={280} />}
      <Stats items={stats} />
      {parts.length > 1 && (
        <>
          <SectionTitle title="Splits" />
          <Panel>
            {parts.map((p, i) => {
              const pace = p.seconds / (Number(p.label) < 1 ? Number(p.label) : 1);
              return (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text variant="label" quiet style={{ width: 40 }}>
                    {p.label}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <View
                      style={{
                        height: 10,
                        borderRadius: 4,
                        backgroundColor: colors.data.time,
                        width: `${(pace / slowest) * 100}%`,
                      }}
                    />
                  </View>
                  <Text variant="number">{formatClock(p.seconds)}</Text>
                </View>
              );
            })}
          </Panel>
        </>
      )}
      {!!a.note && (
        <Panel>
          <Text>{a.note}</Text>
        </Panel>
      )}
      <Button icon="edit" label="Edit" onPress={() => router.push({ pathname: '/cardio/log', params: { id: a.id } })} />
      <Button
        kind="danger"
        icon="trash"
        label="Delete"
        onPress={() => {
          diary.remove('activities', a.id, `Deleted the ${ACTIVITY_NAMES[a.kind].toLowerCase()}`);
          router.back();
        }}
      />
    </Screen>
  );
}
