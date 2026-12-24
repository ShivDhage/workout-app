import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { TrendLine } from '@/components/charts';
import { fromBase, METRIC_NAMES, metricUnit, readings, smooth, toBase, weeklyChange } from '@/domain/body';
import { addDays, formatDate } from '@/domain/dates';
import { METRICS, type MetricKind } from '@/domain/diary';
import { formatNumber } from '@/domain/units';
import { newId, useSettings } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useToday } from '@/state/today';
import { Button, Chip, Empty, Field, ListGroup, ListRow, Panel, Screen, SectionTitle, Segmented } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const RANGES = ['1m', '3m', '1y', 'all'] as const;
const DAYS = { '1m': 30, '3m': 91, '1y': 365, all: 36500 };
const LIMITS: Partial<Record<string, number>> = { lb: 1000, kg: 450, '%': 75, in: 100, cm: 250 };
const round = (n: number) => formatNumber(Math.round(n * 10) / 10);

export default function BodyScreen() {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettings();
  const metrics = useEntries('body_metrics');
  const diary = useDiary();
  const [kind, setKind] = useState<MetricKind>('weight');
  const [range, setRange] = useState<(typeof RANGES)[number]>('3m');
  const [draft, setDraft] = useState('');
  if (!settings || !metrics) return null;

  const unit = metricUnit(kind, settings.unit);
  const all = readings(metrics, kind, unit);
  const line = kind === 'weight' ? smooth(all) : all;
  const from = addDays(today, -DAYS[range]);
  const shown = line.filter((p) => p.date >= from);
  const change = weeklyChange(line);
  const value = Number(draft.replace(',', '.'));
  const valid = draft.trim() !== '' && value > 0 && value <= LIMITS[unit]!;
  const format = (n: number) => `${round(n)}${unit === '%' ? '%' : ` ${unit}`}`;

  const save = () => {
    const already = metrics.find((m) => m.kind === kind && m.localDate === today && !m.source);
    diary.log('body_metrics', {
      id: already?.id ?? newId(),
      localDate: today,
      kind,
      value,
      unit,
      base: toBase(value, unit),
      source: null,
    });
    setDraft('');
  };
  const latest = METRICS.flatMap((k) => {
    const last = metrics.filter((m) => m.kind === k).at(-1);
    return last && k !== kind ? [{ kind: k, last }] : [];
  });

  return (
    <Screen>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {METRICS.map((k) => (
          <Chip
            key={k}
            label={METRIC_NAMES[k]}
            selected={k === kind}
            onPress={() => {
              setKind(k);
              setDraft('');
            }}
          />
        ))}
      </ScrollView>
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field
              label={`${METRIC_NAMES[kind]} today (${unit})`}
              value={draft}
              onChangeText={setDraft}
              keyboardType="decimal-pad"
              placeholder={all.length ? round(all.at(-1)!.value) : ''}
              onSubmitEditing={() => valid && save()}
            />
          </View>
          <Button kind="primary" icon="check" label="Log" disabled={!valid} onPress={save} />
        </View>
        {draft !== '' && !valid && (
          <Text variant="small" quiet>
            Enter a number up to {LIMITS[unit]}.
          </Text>
        )}
      </Panel>
      {all.length === 0 ? (
        <Empty
          icon="body"
          title={`No ${METRIC_NAMES[kind].toLowerCase()} yet`}
          text="Log the first reading above. The trend appears here."
        />
      ) : (
        <Panel>
          <Segmented
            hideLabel
            label="Range"
            options={RANGES}
            names={{ '1m': '1 mo', '3m': '3 mo', '1y': '1 yr', all: 'All' }}
            value={range}
            onChange={setRange}
          />
          {shown.length > 0 ? (
            <TrendLine
              key={`${kind}-${range}`}
              points={shown}
              faint={kind === 'weight' ? all.filter((p) => p.date >= from) : undefined}
              colour={colors.data.time}
              format={format}
            />
          ) : (
            <Text quiet>Nothing logged in this range.</Text>
          )}
          {kind === 'weight' && (
            <Text variant="small" quiet>
              The line evens out daily swings from water and food. Dots are your readings.
              {change != null &&
                ` Lately it is ${Math.abs(change) < 0.05 ? 'steady' : `${change > 0 ? 'up' : 'down'} ${format(Math.abs(change))} a week`}.`}
            </Text>
          )}
        </Panel>
      )}
      <ListGroup>
        <ListRow
          icon="camera"
          tint={colors.data.time}
          title="Progress photos"
          detail="Private, behind Face ID or your passcode"
          onPress={() => router.push('/photos')}
        />
      </ListGroup>
      {latest.length > 0 && (
        <>
          <SectionTitle title="Latest" />
          <ListGroup>
            {latest.map(({ kind: k, last }) => {
              const u = metricUnit(k, settings.unit);
              const v = last.unit === u ? last.value : fromBase(last.base, u);
              return (
                <ListRow
                  key={k}
                  title={METRIC_NAMES[k]}
                  detail={formatDate(last.localDate)}
                  value={`${round(v)}${u === '%' ? '%' : ` ${u}`}`}
                  onPress={() => setKind(k)}
                />
              );
            })}
          </ListGroup>
        </>
      )}
      {all.length > 0 && (
        <>
          <SectionTitle title="Readings" />
          <ListGroup>
            {metrics
              .filter((m) => m.kind === kind)
              .reverse()
              .slice(0, 30)
              .map((m) => (
                <ListRow
                  key={m.id}
                  title={`${formatNumber(m.value)}${m.unit === '%' ? '%' : ` ${m.unit}`}`}
                  detail={`${formatDate(m.localDate, true)}${m.source ? ' · Apple Health' : ''}`}
                  action={{
                    icon: 'trash',
                    label: `Delete the reading from ${formatDate(m.localDate)}`,
                    onPress: () => diary.remove('body_metrics', m.id, 'Deleted the reading'),
                  }}
                />
              ))}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}
