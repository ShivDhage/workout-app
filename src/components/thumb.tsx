import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import library from '@/data/library.json';
import type { Exercise } from '@/domain/types';
import { photoUrl } from '@/platform/photo-url';
import { Icon } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

const WITH_PHOTOS = new Set(library.exercises.filter((e) => e.hasPhotos).map((e) => e.key));

/** The exercise's first photo, kept on the phone once seen. Without one, or offline the first time, an icon. */
export function Thumb({ exercise, size = 52 }: { exercise: Pick<Exercise, 'id' | 'sourceId'>; size?: number }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const key = exercise.sourceId;
  const show = key && WITH_PHOTOS.has(key) && failed !== key;
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.27,
        borderCurve: 'continuous',
        overflow: 'hidden',
        backgroundColor: show ? '#FFFFFF' : colors.control,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {show ? (
        <Image
          source={photoUrl(key, 0)}
          recyclingKey={key}
          cachePolicy="disk"
          contentFit="cover"
          transition={150}
          onError={() => setFailed(key)}
          style={{ width: size, height: size }}
        />
      ) : (
        <Icon name="dumbbell" color={colors.quiet} size={size * 0.42} />
      )}
    </View>
  );
}
