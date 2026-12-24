import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { fatigueSigns } from '@/domain/coach';
import { addDays } from '@/domain/dates';
import type { Session } from '@/domain/session';
import { useSetSetting, type Settings } from '@/state/data';
import { useEntries } from '@/state/diary';
import { useActiveRun, usePrograms } from '@/state/program';
import { useToday } from '@/state/today';
import { Button, ListGroup, ListRow, Panel } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** The program week in progress, or a lighter week when the log suggests one. */
export function CoachCard({ sessions, settings }: { sessions: Session[]; settings: Settings }) {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const active = useActiveRun();
  const checks = useEntries('readiness');
  const programs = usePrograms();
  const setSetting = useSetSetting();
  if (active === undefined || !checks) return null;
  const row = active && (
    <ListGroup>
      <ListRow
        icon="layers"
        tint={active.week.kind === 'deload' ? colors.data.good : colors.data.time}
        title={active.run.weeks.length > 1 ? `Week ${active.index + 1} of ${active.run.weeks.length}` : active.run.name}
        detail={
          active.week.kind === 'deload'
            ? 'Fewer sets at the same weights'
            : `${active.run.name} · effort about ${active.week.effort} of 10`
        }
        onPress={() => router.push('/coach/programs')}
      />
    </ListGroup>
  );
  const quiet = settings.fatigueSnoozed != null && settings.fatigueSnoozed > today;
  const signs =
    active?.week.kind === 'deload' || quiet ? [] : fatigueSigns(sessions, checks, today, settings.weekStartsOn);
  return (
    <>
      {row}
      {signs.length > 0 && (
        <Panel>
          <Text variant="heading">Time for a lighter week?</Text>
          <View style={{ gap: 4 }}>
            {signs.map((s) => (
              <Text key={s}>{s}</Text>
            ))}
            <Text variant="small" quiet>
              It keeps your weights and drops about 40% of the sets for 7 days.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button grow kind="primary" label="Go lighter" onPress={programs.lightWeek} />
            <Button grow label="Not now" onPress={() => setSetting('fatigue_snoozed', addDays(today, 7))} />
          </View>
        </Panel>
      )}
    </>
  );
}
