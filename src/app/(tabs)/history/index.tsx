import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ProgressOverview } from '@/components/progress-overview';
import { SessionLog } from '@/components/session-log';
import { useExercises, useSettings } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Empty, Header, IconButton, Screen, Segmented } from '@/ui/controls';

export default function ProgressScreen() {
  const today = useToday();
  const router = useRouter();
  const sessions = useSessions();
  const settings = useSettings();
  const exercises = useExercises();
  const schedule = useSchedule();
  const [view, setView] = useState<'overview' | 'log'>('overview');
  if (!sessions || !settings || !exercises || !schedule) return null;
  const month = today.slice(0, 7);
  const thisMonth = sessions.filter((s) => s.localDate.startsWith(month)).length;

  return (
    <Screen tab>
      <Header title="Progress" subtitle={`${thisMonth} ${thisMonth === 1 ? 'workout' : 'workouts'} this month`}>
        <IconButton kind="filled" icon="plus" label="Add a past workout" onPress={() => router.push('/add-past')} />
      </Header>
      <Segmented
        hideLabel
        label="View"
        options={['overview', 'log'] as const}
        names={{ log: 'History' }}
        value={view}
        onChange={setView}
      />
      {view === 'log' ? (
        <SessionLog sessions={sessions} settings={settings} />
      ) : sessions.length === 0 ? (
        <Empty
          icon="chart"
          title="Your progress starts here"
          text="Finish a workout and your week, volume, muscles and records show up on this page."
        />
      ) : (
        <ProgressOverview sessions={sessions} settings={settings} exercises={exercises} schedule={schedule} />
      )}
    </Screen>
  );
}
