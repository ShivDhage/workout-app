import { useRouter } from 'expo-router';
import { useState } from 'react';

import { formatDate, weekOf } from '@/domain/dates';
import type { Schedule } from '@/domain/schedule';
import type { Session } from '@/domain/session';
import { consistency, weeklyTotals, type WeekTotal } from '@/domain/stats';
import { fromKg } from '@/domain/units';
import type { Exercise } from '@/domain/types';
import type { Settings } from '@/state/data';
import { ListGroup, ListRow, Panel, SectionTitle, Segmented } from '@/ui/controls';
import { Rise } from '@/ui/rise';
import { useTheme } from '@/ui/theme';

import { BarChart, ConsistencyGrid } from './charts';
import { MuscleSplit } from './muscle-split';
import { MuscleWeek } from './muscle-week';
import { TopLifts } from './top-lifts';
import { WeekGoal } from './week-goal';
import { useToday } from '@/state/today';

const MEASURES = ['volume', 'sets', 'time'] as const;

export function ProgressOverview({
  sessions,
  settings,
  exercises,
  schedule,
}: {
  sessions: Session[];
  settings: Settings;
  exercises: Map<string, Exercise>;
  schedule: Schedule;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const [measure, setMeasure] = useState<(typeof MEASURES)[number]>('volume');
  const today = useToday();
  const weeks = weeklyTotals(sessions, today, settings.weekStartsOn, 10);
  const value = (w: WeekTotal) =>
    measure === 'volume' ? Math.round(fromKg(w.volumeKg, settings.unit)) : measure === 'sets' ? w.sets : w.minutes;
  const unit = measure === 'volume' ? settings.unit : measure === 'sets' ? 'sets' : 'min';
  const thisWeek = weekOf(today, settings.weekStartsOn)[0];
  return (
    <>
      <Rise>
        <WeekGoal sessions={sessions} settings={settings} schedule={schedule} />
      </Rise>
      <Rise order={1}>
        <SectionTitle title="Week by week" />
      </Rise>
      <Rise order={2}>
        <Panel>
          <Segmented hideLabel label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />
          <BarChart
            colour={measure === 'time' ? colors.data.time : colors.data.effort}
            format={(n) => `${n.toLocaleString()} ${unit}`}
            bars={weeks.map((w) => ({
              key: w.start,
              label: `${Number(w.start.slice(8))}/${Number(w.start.slice(5, 7))}`,
              title: w.start === thisWeek ? 'This week' : `Week of ${formatDate(w.start)}`,
              value: value(w),
            }))}
          />
        </Panel>
      </Rise>
      <SectionTitle title="Muscles this week" action="Targets" onAction={() => router.push('/muscles')} />
      <MuscleWeek sessions={sessions} exercises={exercises} settings={settings} />
      <SectionTitle title="Consistency" />
      <Panel>
        <ConsistencyGrid weeks={consistency(sessions, today, settings.weekStartsOn, 18)} />
      </Panel>
      <SectionTitle title="Where your sets go" note="Last 4 weeks" />
      <MuscleSplit sessions={sessions} exercises={exercises} />
      <TopLifts sessions={sessions} settings={settings} />
      <ListGroup>
        <ListRow
          icon="body"
          tint={colors.data.time}
          title="Body"
          detail="Weight, measurements and photos"
          onPress={() => router.push('/body')}
        />
        <ListRow
          icon="flame"
          tint={colors.data.days}
          title="Streak and awards"
          detail="Badges, challenges and weeks off"
          onPress={() => router.push('/awards')}
        />
        <ListRow
          icon="star"
          tint={colors.data.effort}
          title="Recap"
          detail="Your month or year as a picture"
          onPress={() => router.push('/recap')}
        />
      </ListGroup>
    </>
  );
}
