import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ComparePhotos } from '@/components/compare-photos';
import { LockGate } from '@/components/lock-gate';
import { formatDate, localDate } from '@/domain/dates';
import { POSES, type Pose, type ProgressPhoto } from '@/domain/diary';
import { ownPhotoUri, storeOwnPhoto } from '@/platform/files';
import { showMenu } from '@/platform/menu';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { Button, Empty, Panel, Screen, SectionTitle, Segmented } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { RADIUS, useTheme } from '@/ui/theme';

export default function PhotosScreen() {
  return (
    <LockGate reason="See your progress photos">
      <Photos />
    </LockGate>
  );
}

function Photos() {
  const router = useRouter();
  const { colors } = useTheme();
  const photos = useEntries('progress_photos');
  const diary = useDiary();
  const [pose, setPose] = useState<Pose>('front');
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  if (!photos) return null;
  const shown = photos.filter((p) => p.pose === pose);
  // Until two are chosen, the oldest and the newest are compared.
  const chosen = shown.filter((p) => picked.includes(p.id));
  const pair: ProgressPhoto[] = chosen.length === 2 ? chosen : shown.length > 1 ? [shown[0], shown.at(-1)!] : [];
  const [after, before] = pair;

  const add = async () => {
    setMessage('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, exif: true });
      if (result.canceled) return;
      const { uri, exif } = result.assets[0];
      const taken = /^(\d{4}):(\d{2}):(\d{2})/.exec(String(exif?.DateTimeOriginal ?? ''));
      const file = `${newId()}.jpg`;
      await storeOwnPhoto(uri, file);
      await diary.save('progress_photos', {
        id: newId(),
        localDate: taken ? `${taken[1]}-${taken[2]}-${taken[3]}` : localDate(),
        pose,
        file,
      });
    } catch {
      setMessage('That photo could not be added.');
    }
  };

  return (
    <Screen>
      <Segmented
        hideLabel
        label="Pose"
        options={POSES}
        value={pose}
        onChange={(p) => {
          setPose(p);
          setPicked([]);
        }}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          grow
          kind="primary"
          icon="camera"
          label="Take a photo"
          onPress={() => router.push({ pathname: '/photos/camera', params: { pose } })}
        />
        <Button icon="image" label="Library" onPress={add} />
      </View>
      {message !== '' && <Text accessibilityLiveRegion="polite">{message}</Text>}
      {shown.length === 0 ? (
        <Empty
          icon="image"
          title={`No ${pose} photos yet`}
          text="The camera lays your last photo over the picture, so every one lines up."
        />
      ) : (
        <>
          {before && after && (
            <Panel>
              <ComparePhotos before={before} after={after} />
            </Panel>
          )}
          <SectionTitle
            title="All photos"
            note={shown.length > 1 ? 'Tap two to compare them. Hold one to delete it.' : 'Hold it to delete.'}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {shown.map((p) => {
              const on = picked.includes(p.id);
              return (
                <Press
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${pose} photo, ${formatDate(p.localDate, true)}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id].slice(-2))}
                  onLongPress={() =>
                    showMenu(formatDate(p.localDate, true), [
                      {
                        label: 'Delete photo',
                        destructive: true,
                        onPress: () => diary.remove('progress_photos', p.id, 'Deleted the photo'),
                      },
                    ])
                  }
                  style={[styles.photo, { borderColor: on ? colors.accent : 'transparent' }]}>
                  <Image source={{ uri: ownPhotoUri(p.file) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.date}>
                    {on && <Icon name="check" color="#FFFFFF" size={14} />}
                    <Text variant="small" color="#FFFFFF">
                      {formatDate(p.localDate).slice(4)}
                    </Text>
                  </View>
                </Press>
              );
            })}
          </View>
        </>
      )}
      <Text variant="small" quiet>
        These photos stay in this app. They are not in your photo library, and backups leave them out.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: {
    flexBasis: '30%',
    flexGrow: 1,
    maxWidth: '32.5%',
    aspectRatio: 3 / 4,
    borderRadius: RADIUS.button,
    borderWidth: 3,
    overflow: 'hidden',
  },
  date: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 6,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: '#00000080',
  },
});
