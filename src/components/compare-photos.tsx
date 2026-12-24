import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDate } from '@/domain/dates';
import type { ProgressPhoto } from '@/domain/diary';
import { ownPhotoUri } from '@/platform/files';
import { Segmented } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { RADIUS } from '@/ui/theme';

/** Two photos next to each other, or on top of each other with a divider to drag. */
export function ComparePhotos({ before, after }: { before: ProgressPhoto; after: ProgressPhoto }) {
  const [view, setView] = useState<'side' | 'slide'>('side');
  const [width, setWidth] = useState(0);
  const [part, setPart] = useState(0.5);
  const drag = (x: number) => {
    if (width) setPart(Math.min(0.98, Math.max(0.02, x / width)));
  };
  const uri = (p: ProgressPhoto) => ({ uri: ownPhotoUri(p.file) });
  return (
    <>
      <Segmented
        hideLabel
        label="Compare"
        options={['side', 'slide'] as const}
        names={{ side: 'Side by side', slide: 'Slider' }}
        value={view}
        onChange={setView}
      />
      {view === 'side' ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[before, after].map((p) => (
            <View key={p.id} style={{ flex: 1, gap: 6 }}>
              <Image source={uri(p)} style={styles.half} contentFit="cover" />
              <Text variant="small" quiet style={{ textAlign: 'center' }}>
                {formatDate(p.localDate, true)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Drag to compare"
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) =>
              setPart((v) =>
                Math.min(0.98, Math.max(0.02, v + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))),
              )
            }
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => drag(e.nativeEvent.locationX)}
            onResponderMove={(e) => drag(e.nativeEvent.locationX)}
            style={styles.stage}>
            <View style={{ flex: 1, pointerEvents: 'none' }}>
              <Image source={uri(after)} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={[styles.reveal, { width: width * part }]}>
                <Image source={uri(before)} style={{ width, height: '100%' }} contentFit="cover" />
              </View>
              <View style={[styles.line, { left: width * part - 1.5 }]}>
                <View style={styles.handle}>
                  <Icon name="swap" color="#16151B" size={16} />
                </View>
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="small" quiet>
              {formatDate(before.localDate, true)}
            </Text>
            <Text variant="small" quiet>
              {formatDate(after.localDate, true)}
            </Text>
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  half: { aspectRatio: 3 / 4, borderRadius: RADIUS.button },
  stage: { aspectRatio: 3 / 4, borderRadius: RADIUS.button, overflow: 'hidden' },
  reveal: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  line: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
