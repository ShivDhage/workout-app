// Small charts drawn by hand. One measure each, thin marks, quiet axes. Tapping a mark shows its value.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { formatDate, type DateKey } from '@/domain/dates';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export type Bar = { key: string; label: string; value: number; title: string };

/** Columns from one baseline. The latest is selected until another is tapped. */
export function BarChart({
  bars,
  colour,
  format,
  height = 120,
  goal,
}: {
  bars: Bar[];
  colour: string;
  format: (value: number) => string;
  height?: number;
  goal?: { value: number; label: string };
}) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = bars.find((b) => b.key === picked) ?? bars[bars.length - 1];
  const top = Math.max(1, goal?.value ?? 0, ...bars.map((b) => b.value));
  if (!chosen) return null;
  return (
    <View style={{ gap: 10 }}>
      <View accessible accessibilityLabel={`${chosen.title}: ${format(chosen.value)}`}>
        <Text variant="title">{format(chosen.value)}</Text>
        <Text variant="small" quiet>
          {chosen.title}
        </Text>
      </View>
      <View style={{ height, flexDirection: 'row' }}>
        {goal && (
          <View
            aria-hidden
            style={[styles.goal, { bottom: (goal.value / top) * (height - 1), borderColor: colors.quiet }]}
          />
        )}
        {bars.map((bar) => (
          <Pressable
            key={bar.key}
            accessibilityRole="button"
            accessibilityLabel={`${bar.title}: ${format(bar.value)}`}
            accessibilityState={{ selected: bar.key === chosen.key }}
            onPress={() => setPicked(bar.key)}
            style={styles.slot}>
            <View
              style={{
                width: '62%',
                maxWidth: 24,
                height: bar.value ? Math.max(4, (bar.value / top) * height) : 2,
                backgroundColor: bar.value ? colour : colors.control,
                opacity: bar.key === chosen.key || !bar.value ? 1 : 0.45,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {bars.map((bar) => (
          <Text key={bar.key} variant="small" quiet style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>
            {bar.label}
          </Text>
        ))}
      </View>
      {goal && (
        <Text variant="small" quiet>
          Dashed line: {goal.label}
        </Text>
      )}
    </View>
  );
}

/** A year-style grid of training days, one hue from light to strong. */
export function ConsistencyGrid({ weeks }: { weeks: { date: DateKey; sets: number | null }[][] }) {
  const { colors, scheme } = useTheme();
  const steps =
    scheme === 'dark'
      ? [colors.control, '#5E1F36', '#96284B', colors.data.effort]
      : [colors.control, '#F3B4C5', '#E3708F', colors.data.effort];
  const level = (sets: number) => (sets === 0 ? 0 : sets < 10 ? 1 : sets < 20 ? 2 : 3);
  const trained = weeks.flat().filter((d) => d.sets).length;
  return (
    <View accessible accessibilityLabel={`${trained} training days in ${weeks.length} weeks`} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {weeks.map((week) => (
          <View key={week[0].date} style={{ flex: 1, gap: 4 }}>
            {week.map((day) => (
              <View
                key={day.date}
                style={{
                  aspectRatio: 1,
                  borderRadius: 4,
                  backgroundColor: day.sets == null ? 'transparent' : steps[level(day.sets)],
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Text variant="small" quiet style={{ flex: 1 }}>
          Since {formatDate(weeks[0][0].date)}
        </Text>
        <Text variant="small" quiet>
          Rest
        </Text>
        {steps.map((c) => (
          <View key={c} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
        ))}
        <Text variant="small" quiet>
          20+ sets
        </Text>
      </View>
    </View>
  );
}

/** One measure over time. `faint` draws the raw readings behind a smoothed line. */
export function TrendLine({
  points,
  faint,
  colour,
  format,
  height = 150,
}: {
  points: { date: DateKey; value: number }[];
  faint?: { date: DateKey; value: number }[];
  colour: string;
  format: (value: number) => string;
  height?: number;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length === 0) return null;
  const at = Math.min(picked ?? points.length - 1, points.length - 1);
  const values = [...points, ...(faint ?? [])].map((p) => p.value);
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const start = Date.parse(points[0].date);
  const days = Date.parse(points[points.length - 1].date) - start || 1;
  const x = (date: DateKey) =>
    points.length === 1 ? width / 2 : 8 + ((Date.parse(date) - start) / days) * (width - 16);
  const y = (value: number) => 10 + (1 - (value - low) / span) * (height - 20);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(p.value)}`).join('');
  return (
    <View style={{ gap: 6 }}>
      <View accessible accessibilityLabel={`${formatDate(points[at].date, true)}: ${format(points[at].value)}`}>
        <Text variant="title">{format(points[at].value)}</Text>
        <Text variant="small" quiet>
          {formatDate(points[at].date, true)}
        </Text>
      </View>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height} style={{ pointerEvents: 'none' }}>
            {[10, height / 2, height - 10].map((v) => (
              <Line key={v} x1={0} x2={width} y1={v} y2={v} stroke={colors.control} strokeWidth={1} />
            ))}
            {faint?.map((p) => (
              <Circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={2.5} fill={colors.quiet} opacity={0.6} />
            ))}
            {points.length > 1 && (
              <>
                <Path
                  d={`${line}L${x(points[points.length - 1].date)} ${height}L${x(points[0].date)} ${height}Z`}
                  fill={colour}
                  opacity={0.12}
                />
                <Path
                  d={line}
                  stroke={colour}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            )}
            <Circle
              cx={x(points[at].date)}
              cy={y(points[at].value)}
              r={6}
              fill={colour}
              stroke={colors.panel}
              strokeWidth={2}
            />
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="small" quiet>
          Low {format(Math.min(...points.map((p) => p.value)))}
        </Text>
        <Text variant="small" quiet>
          High {format(Math.max(...points.map((p) => p.value)))}
        </Text>
      </View>
    </View>
  );

  function pick(position: number) {
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.date) - position) < Math.abs(x(points[best].date) - position)) best = i;
    });
    setPicked(best);
  }
}

/** Progress in a target range, for one row of a list. */
export function RangeBar({ value, low, high, colour }: { value: number; low: number; high: number; colour: string }) {
  const { colors } = useTheme();
  const top = Math.max(high * 1.25, value);
  const part = (n: number) => `${(n / top) * 100}%` as const;
  return (
    <View aria-hidden style={{ height: 8, borderRadius: 4, backgroundColor: colors.control, overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute',
          left: part(low),
          width: part(high - low),
          height: 8,
          backgroundColor: colors.raised,
        }}
      />
      <View style={{ width: part(value), height: 8, borderRadius: 4, backgroundColor: colour }} />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
});
