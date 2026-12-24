import { View } from 'react-native';

import { weekGoal } from '@/domain/goal';
import type { Schedule } from '@/domain/schedule';
import type { Session } from '@/domain/session';
import { weeklyTotals, weekStreak } from '@/domain/stats';
import type { Settings } from '@/state/data';
import { useToday } from '@/state/today';
import { Panel } from '@/ui/controls';
import { Icon, type IconName } from '@/ui/icon';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

function Fact({ icon, colour, value, label }: { icon: IconName; colour: string; value: string; label: string }) {
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name={icon} color={colour} size={20} />
      <Text variant="number">{value}</Text>
      <Text variant="small" quiet style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** This week at a glance: training days against the goal, sets, time and the streak. */
export function WeekGoal({
  sessions,
  settings,
  schedule,
}: {
  sessions: Session[];
  settings: Settings;
  schedule: Schedule;
}) {
  const { colors } = useTheme();
  const today = useToday();
  const week = weeklyTotals(sessions, today, settings.weekStartsOn, 1)[0];
  const goalOf = (start: string) => weekGoal(settings.goals, schedule, start);
  const goal = goalOf(week.start);
  const streak = weekStreak(sessions, today, settings.weekStartsOn, goalOf, settings.frozenWeeks);
  return (
    <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
      <View accessible accessibilityLabel={`${week.days} of ${goal} training days this week`}>
        <Ring part={week.days / goal} size={124} width={13} colour={colors.data.effort}>
          <Text variant="title">
            {week.days}/{goal}
          </Text>
          <Text variant="small" quiet>
            this week
          </Text>
        </Ring>
      </View>
      <View style={{ flex: 1, gap: 10 }}>
        <Fact icon="dumbbell" colour={colors.data.effort} value={String(week.sets)} label="working sets" />
        <Fact icon="clock" colour={colors.data.time} value={String(week.minutes)} label="minutes" />
        <Fact
          icon="flame"
          colour={colors.data.days}
          value={String(streak.current)}
          label={streak.current === 1 ? 'week streak' : 'weeks streak'}
        />
      </View>
    </Panel>
  );
}
