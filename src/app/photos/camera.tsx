import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LockGate } from '@/components/lock-gate';
import { localDate } from '@/domain/dates';
import type { Pose } from '@/domain/diary';
import { ownPhotoUri, storeOwnPhoto } from '@/platform/files';
import { buzz } from '@/platform/haptics';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { Button, Empty, IconButton, Screen } from '@/ui/controls';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';

const WAITS = [0, 5, 10];

export default function PhotoCameraScreen() {
  return (
    <LockGate reason="Take a progress photo">
      <PhotoCamera />
    </LockGate>
  );
}

function PhotoCamera() {
  const { pose = 'front' } = useLocalSearchParams<{ pose?: Pose }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const photos = useEntries('progress_photos');
  const diary = useDiary();
  const [permission, ask] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [ghost, setGhost] = useState(true);
  const [wait, setWait] = useState(5);
  const [left, setLeft] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const take = async () => {
    setLeft(null);
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (!shot) return;
      buzz();
      const file = `${newId()}.jpg`;
      await storeOwnPhoto(shot.uri, file);
      await diary.save('progress_photos', { id: newId(), localDate: localDate(), pose, file });
      router.back();
    } catch {
      setMessage('The photo could not be taken. Try again.');
    }
  };
  useEffect(() => {
    if (left == null) return;
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : take()), 1000);
    return () => clearTimeout(timer);
    // Counts down one second at a time. The rest is read when it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  if (!permission || !photos) return null;
  if (!permission.granted)
    return (
      <Screen>
        <Empty icon="camera" title="Camera needed" text="It is used for progress photos and for scanning codes.">
          <Button
            kind="primary"
            label={permission.canAskAgain ? 'Allow the camera' : 'Open Settings'}
            onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())}
          />
        </Empty>
      </Screen>
    );
  const last = photos.find((p) => p.pose === pose);
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <CameraView
        ref={camera}
        style={{ flex: 1 }}
        facing={facing}
        mirror={facing === 'front'}
        onCameraReady={() => setReady(true)}
      />
      {last && ghost && (
        <Image
          source={{ uri: ownPhotoUri(last.file) }}
          style={[StyleSheet.absoluteFill, { opacity: 0.35, pointerEvents: 'none' }]}
          contentFit="cover"
        />
      )}
      {left != null && (
        <View style={styles.count}>
          <Text variant="hero" color="#FFFFFF" accessibilityLiveRegion="assertive">
            {left}
          </Text>
        </View>
      )}
      <View style={[styles.bar, { paddingBottom: insets.bottom + 16 }]}>
        {message !== '' && <Text color="#FFFFFF">{message}</Text>}
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
          <Button
            icon="clock"
            label={wait ? `${wait} s` : 'No wait'}
            onPress={() => setWait(WAITS[(WAITS.indexOf(wait) + 1) % WAITS.length])}
          />
          {last && <Button icon="layers" label={ghost ? 'Hide last' : 'Show last'} onPress={() => setGhost(!ghost)} />}
        </View>
        <View style={styles.row}>
          <IconButton kind="filled" icon="close" label="Close" onPress={() => router.back()} />
          <Press
            accessibilityRole="button"
            accessibilityLabel={left == null ? 'Take the photo' : 'Stop the countdown'}
            disabled={!ready}
            onPress={() => (left != null ? setLeft(null) : wait ? setLeft(wait) : take())}
            style={[styles.shutter, !ready && { opacity: 0.5 }]}>
            <View style={styles.inner} />
          </Press>
          <IconButton
            kind="filled"
            icon="swap"
            label="Switch camera"
            onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  count: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    gap: 16,
    backgroundColor: '#00000066',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF' },
});
