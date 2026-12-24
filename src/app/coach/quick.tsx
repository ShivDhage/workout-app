import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Cover, CoverButton, coverMuscles } from '@/components/cover';
import { exerciseCount } from '@/domain/builder';
import { estimateMinutes } from '@/domain/estimate';
import { buildTemplate, KIT_NAMES, KITS, TEMPLATES, type Kit } from '@/domain/templates';
import { newId, useExercises, useSettings } from '@/state/data';
import { usePrograms, useTemplateExercises } from '@/state/program';
import { useActiveSession, useSessionActions } from '@/state/session';
import { Button, Choice, Empty, Screen } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';

const TIMES = ['any', '30', '45'] as const;

export default function QuickStartScreen() {
  const router = useRouter();
  const toast = useToast();
  const exercises = useExercises();
  const settings = useSettings();
  const find = useTemplateExercises();
  const programs = usePrograms();
  const sessions = useSessionActions();
  const active = useActiveSession();
  const [kit, setKit] = useState<Kit | null>(null);
  const [time, setTime] = useState<(typeof TIMES)[number]>('any');
  if (!exercises || !settings || !find || active === undefined) return null;
  const chosen = kit ?? settings.profile?.kit ?? 'gym';
  const list = TEMPLATES.filter((t) => t.kit === chosen)
    .map((t) => ({ t, workout: buildTemplate(t, find, newId, 0, settings.profile ?? undefined) }))
    .map((x) => ({ ...x, minutes: estimateMinutes(x.workout) }))
    .filter((x) => time === 'any' || x.minutes <= Number(time))
    .sort((a, b) => a.minutes - b.minutes);
  return (
    <Screen>
      <Button icon="edit" label="Describe the workout you want" onPress={() => router.push('/coach/request')} />
      <Choice label="Equipment" options={KITS} names={KIT_NAMES} value={chosen} onChange={(k) => k && setKit(k)} />
      <Choice
        label="Time"
        options={TIMES}
        names={{ any: 'Any', '30': 'Up to 30 min', '45': 'Up to 45 min' }}
        value={time}
        onChange={(t) => t && setTime(t)}
      />
      {active && <Text quiet>Finish the workout that is running before you start another.</Text>}
      {list.length === 0 && (
        <Empty icon="clock" title="Nothing that short" text="Allow more time, or choose other equipment." />
      )}
      {list.map(({ t, workout, minutes }, i) => (
        <View key={t.id} style={{ gap: 8 }}>
          <Cover
            cover={i + 1}
            muscles={coverMuscles(workout, exercises)}
            title={t.name}
            facts={[
              { icon: 'flame', text: t.focus },
              { icon: 'dumbbell', text: `${exerciseCount(workout).exercises} exercises` },
              { icon: 'clock', text: `about ${minutes} min` },
            ]}>
            {!active && (
              <CoverButton
                icon="play"
                label="Start now"
                onPress={async () => {
                  // Runs once, so it is logged but not added to your workouts.
                  await sessions.start(workout, true);
                  router.replace('/session');
                }}
              />
            )}
          </Cover>
          <Button
            icon="plus"
            label="Add to my workouts"
            onPress={async () => {
              const saved = await programs.addTemplate(t.id, settings.profile);
              toast({ message: `Added ${saved.name}` });
            }}
          />
        </View>
      ))}
    </Screen>
  );
}
