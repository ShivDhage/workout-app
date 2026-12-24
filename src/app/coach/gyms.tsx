import { useState } from 'react';
import { View } from 'react-native';

import { EQUIPMENT } from '@/domain/types';
import { KIT_EQUIPMENT, KIT_NAMES, KITS } from '@/domain/templates';
import { newId, useSetSetting, useSettings, type Gym } from '@/state/data';
import { Button, Chip, CommitField, Empty, Panel, Screen, SwitchRow } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';

export default function GymsScreen() {
  const settings = useSettings();
  const setSetting = useSetSetting();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  if (!settings) return null;
  const { gyms, gym } = settings;
  const save = (next: Gym[]) => setSetting('gyms', JSON.stringify(next));
  const change = (id: string, patch: Partial<Gym>) => save(gyms.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const add = async (kit: (typeof KITS)[number]) => {
    const made = { id: newId(), name: KIT_NAMES[kit], equipment: KIT_EQUIPMENT[kit], plates: {} };
    await save([...gyms, made]);
    if (!gym) await setSetting('gym', made.id);
    setOpen(made.id);
  };
  return (
    <Screen>
      {gyms.length === 0 && (
        <Empty
          icon="dumbbell"
          title="Where do you train?"
          text="Swaps, the exercise list and the plate calculator then only use what is there."
        />
      )}
      {gyms.map((g) => (
        <Panel key={g.id}>
          <SwitchRow
            label={g.name}
            detail={gym?.id === g.id ? 'You train here now' : `${g.equipment.length} kinds of equipment`}
            value={gym?.id === g.id}
            onChange={(on) => setSetting('gym', on ? g.id : '')}
          />
          {open === g.id ? (
            <>
              <CommitField
                label="Name"
                value={g.name}
                onCommit={(name) => name.trim() && change(g.id, { name: name.trim() })}
              />
              <Text variant="label" quiet>
                What is there
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {EQUIPMENT.map((e) => {
                  const on = g.equipment.includes(e);
                  return (
                    <Chip
                      key={e}
                      label={e.charAt(0).toUpperCase() + e.slice(1)}
                      selected={on}
                      onPress={() =>
                        change(g.id, { equipment: on ? g.equipment.filter((x) => x !== e) : [...g.equipment, e] })
                      }
                    />
                  );
                })}
              </View>
              <Text variant="small" quiet>
                Set its bars and plates in the plate calculator while you train here.
              </Text>
              <Button
                kind="danger"
                icon="trash"
                label="Delete"
                onPress={() => {
                  save(gyms.filter((x) => x.id !== g.id));
                  toast({ message: `Deleted ${g.name}`, undo: () => save(gyms) });
                }}
              />
            </>
          ) : (
            <Button icon="edit" label="Edit" onPress={() => setOpen(g.id)} />
          )}
        </Panel>
      ))}
      <Text variant="label" quiet>
        Add a place
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {KITS.map((k) => (
          <Button key={k} icon="plus" label={KIT_NAMES[k]} onPress={() => add(k)} />
        ))}
      </View>
    </Screen>
  );
}
