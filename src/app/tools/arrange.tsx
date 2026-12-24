import { randomUUID } from 'expo-crypto';
import { View } from 'react-native';

import { joinWithNext, moveSessionGroup, sessionGroups, splitGroup } from '@/domain/arrange';
import type { Session } from '@/domain/session';
import { useActiveSession, useSessionActions } from '@/state/session';
import { Button, IconButton, Panel, Screen } from '@/ui/controls';
import { DragList } from '@/ui/drag-list';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function ArrangeScreen() {
  const { colors } = useTheme();
  const session = useActiveSession();
  const actions = useSessionActions();
  if (!session) return null;
  const groups = sessionGroups(session);
  const change = (next: (s: Session) => Session) => actions.update(session.id, next);
  return (
    <Screen>
      <Text quiet>Hold a block to drag it, or use the arrows. This changes today only.</Text>
      <DragList
        items={groups.map((items) => ({ key: items[0].group.key, draggable: true, items }))}
        onMove={(key, to) => change((s) => moveSessionGroup(s, key, to))}
        render={({ key, items }, handle) => {
          const at = groups.findIndex((g) => g[0].group.key === key);
          const warmup = items[0].group.kind === 'warmup';
          return (
            <Panel style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  {handle?.(
                    <View
                      accessible
                      accessibilityLabel={`${items.map((e) => e.name).join(', ')}. Hold and drag to reorder.`}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
                      <Icon name="grip" color={colors.quiet} size={20} />
                      <View style={{ flex: 1 }}>
                        {items.map((e) => (
                          <Text key={e.id} variant="name">
                            {e.name}
                          </Text>
                        ))}
                      </View>
                    </View>,
                  )}
                </View>
                <IconButton
                  icon="up"
                  label="Move up"
                  disabled={at === 0}
                  onPress={() => change((s) => moveSessionGroup(s, key, at - 1))}
                />
                <IconButton
                  icon="down"
                  label="Move down"
                  disabled={at === groups.length - 1}
                  onPress={() => change((s) => moveSessionGroup(s, key, at + 1))}
                />
              </View>
              {!warmup && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {at < groups.length - 1 && (
                    <Button grow label="Superset with next" onPress={() => change((s) => joinWithNext(s, key))} />
                  )}
                  {items.length > 1 && (
                    <Button grow label="Split" onPress={() => change((s) => splitGroup(s, key, randomUUID))} />
                  )}
                </View>
              )}
            </Panel>
          );
        }}
      />
    </Screen>
  );
}
