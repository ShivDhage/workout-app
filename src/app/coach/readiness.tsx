import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BarChart } from '@/components/charts';
import { readinessAdvice, readinessScore } from '@/domain/coach';
import { addDays, formatDate, weekday, WEEKDAYS } from '@/domain/dates';
import { formatDuration } from '@/domain/summary';
import type { Readiness } from '@/domain/diary';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useLastNight } from '@/state/health';
import { useToday } from '@/state/today';
import { Button, Field, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Press } from '@/ui/press';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { RADIUS, TOUCH, useTheme } from '@/ui/theme';

const QUESTIONS = [
  { key: 'sleep', title: 'Sleep', low: 'Poor', high: 'Great' },
  { key: 'soreness', title: 'Muscles', low: 'Very sore', high: 'Fresh' },
  { key: 'energy', title: 'Energy', low: 'Empty', high: 'Full' },
  { key: 'stress', title: 'Stress', low: 'High', high: 'Calm' },
] as const;
type Answers = Pick<Readiness, 'sleep' | 'soreness' | 'energy' | 'stress'>;

export default function ReadinessScreen() {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const checks = useEntries('readiness');
  const diary = useDiary();
  const night = useLastNight();
  const [draft, setDraft] = useState<Partial<Answers>>({});
  const [pulse, setPulse] = useState<string | null>(null);
  if (!checks) return null;
  const saved = checks.find((c) => c.localDate === today);
  const answers: Partial<Answers> = { ...(saved ?? {}), ...draft };
  const full = QUESTIONS.every((q) => answers[q.key]);
  const score = full ? readinessScore(answers as Answers) : null;
  const resting = saved ? saved.restingHr : (night?.pulse ?? null);
  const hr = Number(pulse ?? resting ?? '');
  const hrValid = !hr || (hr >= 25 && hr <= 150);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <Screen>
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <Ring
          part={(score ?? 0) / 100}
          size={104}
          width={11}
          colour={score != null && score < 40 ? colors.data.days : colors.data.good}>
          <Text variant="title">{score ?? '–'}</Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text variant="heading">{score == null ? 'How are you today?' : 'Readiness'}</Text>
          <Text quiet>{score == null ? 'Four taps. It takes ten seconds.' : readinessAdvice(score)}</Text>
        </View>
      </Panel>
      <Panel style={{ gap: 18 }}>
        {QUESTIONS.map((q) => (
          <View key={q.key} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="name">{q.title}</Text>
              <Text variant="small" quiet>
                {q.low} to {q.high.toLowerCase()}
              </Text>
            </View>
            {q.key === 'sleep' && night?.hours ? (
              <Text variant="small" quiet>
                Apple Health has {formatDuration(Math.round(night.hours * 60) * 60)} asleep last night.
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => {
                const on = answers[q.key] === n;
                return (
                  <Press
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={`${q.title} ${n} of 5${n === 1 ? `, ${q.low}` : n === 5 ? `, ${q.high}` : ''}`}
                    accessibilityState={{ selected: on }}
                    onPress={() => setDraft({ ...draft, [q.key]: n })}
                    style={{
                      flex: 1,
                      minHeight: TOUCH,
                      borderRadius: RADIUS.inner,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? colors.accent : colors.control,
                    }}>
                    <Text variant="number" color={on ? '#FFFFFF' : colors.text}>
                      {n}
                    </Text>
                  </Press>
                );
              })}
            </View>
          </View>
        ))}
        <Field
          label="Resting heart rate (optional)"
          keyboardType="number-pad"
          value={pulse ?? (resting ? String(resting) : '')}
          onChangeText={setPulse}
        />
      </Panel>
      <Button
        kind="primary"
        icon="check"
        label={saved ? 'Update today' : 'Save'}
        disabled={!full || !hrValid}
        onPress={async () => {
          await diary.save('readiness', {
            ...(answers as Answers),
            id: saved?.id ?? newId(),
            localDate: today,
            restingHr: hr ? Math.round(hr) : null,
          });
          router.back();
        }}
      />
      {checks.length > 0 && (
        <>
          <SectionTitle title="Last 7 days" />
          <Panel>
            <BarChart
              colour={colors.data.good}
              format={(n) => (n ? `${n} of 100` : 'No check-in')}
              bars={week.map((date) => {
                const c = checks.find((x) => x.localDate === date);
                return {
                  key: date,
                  label: WEEKDAYS[weekday(date)].slice(0, 2),
                  title: formatDate(date),
                  value: c ? Math.max(1, readinessScore(c)) : 0,
                };
              })}
            />
          </Panel>
        </>
      )}
    </Screen>
  );
}
