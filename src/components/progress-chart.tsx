// Two hand-drawn lines. They differ by dash and marker as well as colour.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { formatDate } from '@/domain/dates';
import type { Point } from '@/domain/progress';
import { formatNumber, fromKg } from '@/domain/units';
import type { WeightUnit } from '@/domain/types';
import { Text } from '@/ui/text';
import { FONTS, useTheme } from '@/ui/theme';

const HEIGHT = 200;
const LEFT = 40;
const PAD = 12;

export function ProgressChart({ points, unit }: { points: Point[]; unit: WeightUnit }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const second = colors.groups[0][0];
  const convert = (kg: number) => Math.round(fromKg(kg, unit) * 10) / 10;
  const values = points
    .flatMap((p) => [p.heaviestKg, p.oneRepMaxKg])
    .filter((v): v is number => v != null)
    .map(convert);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const x = (i: number) =>
    points.length === 1 ? (LEFT + width) / 2 : LEFT + PAD + (i * (width - LEFT - PAD * 2)) / (points.length - 1);
  const y = (kg: number) => PAD + (1 - (convert(kg) - low) / span) * (HEIGHT - PAD * 2);
  const line = (value: (p: Point) => number | null) =>
    points
      .map((p, i) => (value(p) == null ? null : `${x(i)},${y(value(p)!)}`))
      .filter(Boolean)
      .join(' ');
  const last = points[points.length - 1];

  return (
    <View
      accessible
      accessibilityLabel={`Chart from ${formatDate(points[0].date, true)} to ${formatDate(last.date, true)}. Latest best weight ${convert(last.heaviestKg)} ${unit}.`}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ gap: 6 }}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {[high, (high + low) / 2, low].map((v, i) => {
            const at = PAD + (i * (HEIGHT - PAD * 2)) / 2;
            return [
              <Line key={`l${i}`} x1={LEFT} x2={width} y1={at} y2={at} stroke={colors.control} strokeWidth={1} />,
              <SvgText key={`t${i}`} x={0} y={at + 4} fill={colors.quiet} fontSize={11} fontFamily={FONTS.regular}>
                {formatNumber(Math.round(v))}
              </SvgText>,
            ];
          })}
          <Polyline points={line((p) => p.heaviestKg)} fill="none" stroke={colors.accent} strokeWidth={3} />
          <Polyline
            points={line((p) => p.oneRepMaxKg)}
            fill="none"
            stroke={second}
            strokeWidth={3}
            strokeDasharray="7 5"
          />
          {points.map((p, i) => (
            <Circle key={`w${i}`} cx={x(i)} cy={y(p.heaviestKg)} r={4} fill={colors.accent} />
          ))}
          {points.map(
            (p, i) =>
              p.oneRepMaxKg != null && (
                <Rect key={`r${i}`} x={x(i) - 3.5} y={y(p.oneRepMaxKg) - 3.5} width={7} height={7} fill={second} />
              ),
          )}
        </Svg>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: LEFT }}>
        <Text variant="small" quiet>
          {formatDate(points[0].date)}
        </Text>
        <Text variant="small" quiet>
          {formatDate(last.date)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Text variant="small">
          <Text variant="small" color={colors.accentText}>
            ●{' '}
          </Text>
          Best weight ({unit}), solid
        </Text>
        <Text variant="small">
          <Text variant="small" color={second}>
            ■{' '}
          </Text>
          Estimated one-rep max, dashed
        </Text>
      </View>
    </View>
  );
}
