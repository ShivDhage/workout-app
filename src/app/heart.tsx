import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { findStraps, type Strap } from '@/platform/heart-strap';
import { useBeats, useStrap } from '@/state/heart';
import { Button, ListGroup, ListRow, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Text } from '@/ui/text';

const nothing = () => {};

export default function HeartScreen() {
  const { available, strap, status, problem, choose, forget } = useStrap();
  const bpm = useBeats(true, nothing);
  const [found, setFound] = useState<Strap[] | null>(null);
  const [message, setMessage] = useState('');
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const search = async () => {
    setMessage('');
    setFound([]);
    try {
      stop.current = await findStraps(
        (s) => setFound((all) => (all?.some((x) => x.id === s.id) ? all : [...(all ?? []), s])),
        setMessage,
      );
    } catch (error) {
      setFound(null);
      setMessage(error instanceof Error ? error.message : 'Could not search.');
    }
  };

  return (
    <Screen>
      <Panel style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
        <Text variant="title" style={{ fontSize: 72, lineHeight: 80 }}>
          {bpm ?? '–'}
        </Text>
        <Text quiet>
          {!strap ? 'No strap yet' : status === 'on' ? `bpm from ${strap.name}` : `Looking for ${strap.name}`}
        </Text>
      </Panel>
      {!available ? (
        <Text quiet>Straps work in the installed app, not in Expo Go.</Text>
      ) : strap ? (
        <>
          <Text quiet>It connects by itself when you start a workout or record cardio.</Text>
          {problem && status !== 'on' && <Text>{problem}</Text>}
          <Button label="Forget this strap" onPress={forget} />
        </>
      ) : (
        <>
          <Text quiet>Put the strap on first. Most only wake up on skin. Any Bluetooth heart-rate strap works.</Text>
          <Button kind="primary" icon="search" label={found ? 'Search again' : 'Find my strap'} onPress={search} />
          {found && (
            <View style={{ gap: 12 }}>
              <SectionTitle title={found.length ? 'Tap yours' : 'Searching'} />
              {found.length > 0 && (
                <ListGroup>
                  {found.map((s) => (
                    <ListRow
                      key={s.id}
                      icon="heart"
                      title={s.name}
                      onPress={() => {
                        stop.current?.();
                        setFound(null);
                        choose(s);
                      }}
                    />
                  ))}
                </ListGroup>
              )}
            </View>
          )}
        </>
      )}
      {!!message && <Text>{message}</Text>}
    </Screen>
  );
}
