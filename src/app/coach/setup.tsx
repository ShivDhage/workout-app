import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  GOALS,
  KIT_EQUIPMENT,
  KIT_NAMES,
  KITS,
  LEVELS,
  LIMITS,
  programWeeks,
  recommend,
  type Profile,
} from '@/domain/templates';
import { confirm } from '@/platform/confirm';
import { newId, useSetSetting, useSetWeeklyGoal, useSettings } from '@/state/data';
import { usePrograms } from '@/state/program';
import { Button, Chip, Choice, Panel, Screen, SectionTitle, Segmented, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';

const START: Profile = { goal: 'muscle', level: 'some', days: 3, kit: 'gym', limits: [] };

export default function SetupScreen() {
  const router = useRouter();
  const settings = useSettings();
  const setSetting = useSetSetting();
  const setGoal = useSetWeeklyGoal();
  const programs = usePrograms();
  const [draft, setDraft] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  if (!settings || !programs.ready) return null;
  const profile = draft ?? settings.profile ?? START;
  const set = (patch: Partial<Profile>) => setDraft({ ...profile, ...patch });
  const fits = recommend(profile);

  const save = async () => {
    await setSetting('profile', JSON.stringify(profile));
    await setGoal(profile.days);
    await setSetting('onboarded', '1');
    if (settings.gyms.length === 0) {
      const gym = { id: newId(), name: KIT_NAMES[profile.kit], equipment: KIT_EQUIPMENT[profile.kit], plates: {} };
      await setSetting('gyms', JSON.stringify([gym]));
      await setSetting('gym', gym.id);
    }
  };
  const start = (index: number) =>
    confirm(
      `Start ${fits[index].name}?`,
      'Its workouts are added and take over your weekly schedule. Your own workouts stay, and you can undo this.',
      'Start',
      async () => {
        setBusy(true);
        await save();
        await programs.start(fits[index].name, programWeeks(6), fits[index], profile);
        router.dismissTo('/');
      },
    );

  return (
    <Screen>
      <Panel>
        <Choice
          label="What do you train for?"
          options={GOALS}
          names={{ strength: 'Strength', muscle: 'Muscle', fitness: 'General fitness' }}
          value={profile.goal}
          onChange={(goal) => goal && set({ goal })}
        />
        <Segmented
          label="How long have you lifted?"
          options={LEVELS}
          names={{ new: 'New to it', some: 'A while', years: 'Years' }}
          value={profile.level}
          onChange={(level) => set({ level })}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="name" style={{ flex: 1 }}>
            Days a week
          </Text>
          <Stepper label="days a week" value={profile.days} min={2} max={6} onChange={(days) => set({ days })} />
        </View>
        <Choice
          label="What can you use?"
          options={KITS}
          names={KIT_NAMES}
          value={profile.kit}
          onChange={(kit) => kit && set({ kit })}
        />
        <View style={{ gap: 8 }}>
          <Text variant="label" quiet>
            Anything to go easy on?
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {LIMITS.map((l) => {
              const on = profile.limits.includes(l);
              return (
                <Chip
                  key={l}
                  label={l.charAt(0).toUpperCase() + l.slice(1)}
                  selected={on}
                  onPress={() => set({ limits: on ? profile.limits.filter((x) => x !== l) : [...profile.limits, l] })}
                />
              );
            })}
          </View>
          {profile.limits.length > 0 && (
            <Text variant="small" quiet>
              Programs swap in gentler exercises. This is not medical advice: ask a doctor or physio about pain.
            </Text>
          )}
        </View>
      </Panel>
      <SectionTitle title="Programs for you" note="Six weeks that build up, with a lighter last week." />
      {fits.slice(0, 3).map((p, i) => (
        <Panel key={p.id}>
          <View>
            {i === 0 && (
              <Text variant="eyebrow" quiet>
                Best match
              </Text>
            )}
            <Text variant="heading">{p.name}</Text>
            <Text quiet>{p.detail}</Text>
          </View>
          <Button kind={i === 0 ? 'primary' : 'secondary'} label="Start" disabled={busy} onPress={() => start(i)} />
        </Panel>
      ))}
      <Button
        kind="plain"
        label="Only save my answers"
        disabled={busy}
        onPress={async () => {
          await save();
          router.back();
        }}
      />
    </Screen>
  );
}
