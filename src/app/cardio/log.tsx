import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ACTIVITY_NAMES, DETAIL_NAMES, DETAILS, distanceUnit, fromMetres, toMetres } from '@/domain/activity';
import { addDays, formatDate } from '@/domain/dates';
import type { Activity, ActivityKind, MachineDetails } from '@/domain/diary';
import { formatNumber } from '@/domain/units';
import { newId, useSettings } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useToday } from '@/state/today';
import { Button, Field, IconButton, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function LogCardioScreen() {
  const { id, kind = 'treadmill' } = useLocalSearchParams<{ id?: string; kind?: ActivityKind }>();
  const settings = useSettings();
  const all = useEntries('activities');
  if (!settings || !all) return null;
  const saved = all.find((a) => a.id === id);
  return <Form saved={saved} kind={saved?.kind ?? kind} metric={settings.unit === 'kg'} />;
}

function Form({ saved, kind, metric }: { saved?: Activity; kind: ActivityKind; metric: boolean }) {
  const router = useRouter();
  const diary = useDiary();
  const unit = distanceUnit(metric ? 'kg' : 'lb');
  const shown = (n: number | null | undefined) => (n == null ? '' : formatNumber(Math.round(n * 100) / 100));
  const today = useToday();
  const [other, setOther] = useState(saved?.localDate ?? null);
  const date = other ?? today;
  const setDate = (d: string) => setOther(d === today && !saved ? null : d);
  const [draft, setDraft] = useState<Record<string, string>>({
    minutes: saved ? shown(saved.seconds / 60) : '',
    distance: shown(saved?.distanceM == null ? null : fromMetres(saved.distanceM, unit)),
    calories: shown(saved?.calories),
    averageHr: shown(saved?.averageHr),
    note: saved?.note ?? '',
    ...Object.fromEntries(Object.entries(saved?.details ?? {}).map(([k, v]) => [k, shown(v)])),
  });
  const n = (key: string) => {
    // "12:30" is minutes and seconds.
    const [a, b] = (draft[key] ?? '').replace(',', '.').split(':');
    const value = Number(a) + (b ? Number(b) / 60 : 0);
    return a.trim() && Number.isFinite(value) && value >= 0 ? value : null;
  };
  const field = (key: string, label: string, placeholder = '') => (
    <View key={key} style={{ flexGrow: 1, flexBasis: '45%' }}>
      <Field
        label={label}
        placeholder={placeholder}
        keyboardType={key === 'minutes' ? 'numbers-and-punctuation' : 'decimal-pad'}
        value={draft[key] ?? ''}
        onChangeText={(v) => setDraft({ ...draft, [key]: v })}
      />
    </View>
  );
  const details = DETAILS[kind] ?? [];
  const minutes = n('minutes');
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text variant="title" style={{ flex: 1 }}>
          {ACTIVITY_NAMES[kind]}
        </Text>
        <IconButton icon="left" label="The day before" onPress={() => setDate(addDays(date, -1))} />
        <Text variant="label">{date === today ? 'Today' : formatDate(date)}</Text>
        <IconButton
          icon="right"
          label="The day after"
          disabled={date >= today}
          onPress={() => setDate(addDays(date, 1))}
        />
      </View>
      <Panel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {field('minutes', 'Minutes', '20 or 20:30')}
          {kind !== 'jump_rope' && kind !== 'stairs' && field('distance', `Distance (${unit})`)}
          {details.map((d) => field(d, DETAIL_NAMES[d]))}
          {field('calories', 'Calories')}
          {field('averageHr', 'Average heart rate')}
        </View>
        <Field label="Note" value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} />
      </Panel>
      <Button
        kind="primary"
        icon="check"
        label="Save"
        disabled={!minutes || minutes > 1440}
        onPress={async () => {
          const numbers = Object.fromEntries(details.flatMap((d) => (n(d) == null ? [] : [[d, n(d)]])));
          const distance = n('distance');
          const calories = n('calories');
          const pulse = n('averageHr');
          const activity: Activity = {
            id: saved?.id ?? newId(),
            kind,
            localDate: date,
            startedAt:
              saved?.localDate === date
                ? saved.startedAt
                : date === today
                  ? new Date(Date.now() - minutes! * 60_000).toISOString()
                  : new Date(`${date}T12:00:00`).toISOString(),
            seconds: Math.round(minutes! * 60),
            distanceM: distance ? Math.round(toMetres(distance, unit)) : null,
            climbM: saved?.climbM ?? null,
            calories: calories ? Math.round(calories) : null,
            averageHr: pulse ? Math.round(pulse) : null,
            details: Object.keys(numbers).length ? (numbers as MachineDetails) : null,
            route: saved?.route ?? null,
            note: draft.note.trim(),
          };
          // Only a new one is copied to Apple Health.
          await (saved ? diary.save('activities', activity) : diary.log('activities', activity));
          router.back();
        }}
      />
    </Screen>
  );
}
