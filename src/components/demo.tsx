// Demo order: your own clip, then a YouTube link, then the two dataset photos.
import { Image } from 'expo-image';
import { useNetworkState } from 'expo-network';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { youTubeSearchUrl } from '@/domain/youtube';
import type { Exercise } from '@/domain/types';
import { clipUri, ensurePhotos } from '@/platform/files';
import { YouTubePlayer } from '@/platform/youtube-player';
import { useMedia } from '@/state/data';
import { Button } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

function Clip({ name }: { name: string }) {
  const player = useVideoPlayer(clipUri(name), (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.fill} contentFit="contain" nativeControls={false} />;
}

function Photos({ photoKey, name }: { photoKey: string; name: string }) {
  const [result, setResult] = useState<{ key: string; uris: string[] | null }>();
  const still = useReducedMotion();
  const opacity = useSharedValue(0);

  useEffect(() => {
    let live = true;
    ensurePhotos(photoKey)
      .then((uris) => live && setResult({ key: photoKey, uris }))
      .catch(() => live && setResult({ key: photoKey, uris: null }));
    return () => {
      live = false;
    };
  }, [photoKey]);

  useEffect(() => {
    if (still) return;
    opacity.set(
      withRepeat(
        withSequence(
          withDelay(900, withTiming(1, { duration: 350 })),
          withDelay(900, withTiming(0, { duration: 350 })),
        ),
        -1,
      ),
    );
  }, [still, opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const uris = result?.key === photoKey ? result.uris : undefined;
  if (uris === null)
    return (
      <Text quiet style={styles.message}>
        Photos need a connection the first time.
      </Text>
    );
  if (!uris)
    return (
      <Text quiet style={styles.message}>
        Loading photos…
      </Text>
    );
  if (still) {
    return (
      <View style={[styles.fill, { flexDirection: 'row', gap: 4 }]}>
        {uris.map((uri, i) => (
          <Image
            key={uri}
            source={uri}
            style={{ flex: 1 }}
            contentFit="contain"
            accessibilityLabel={`${name}, ${i ? 'end' : 'start'} position`}
          />
        ))}
      </View>
    );
  }
  return (
    <View style={styles.fill} accessible accessibilityLabel={`${name}, start and end positions`}>
      <Image source={uris[0]} style={StyleSheet.absoluteFill} contentFit="contain" />
      <Animated.View style={[StyleSheet.absoluteFill, fade]}>
        <Image source={uris[1]} style={StyleSheet.absoluteFill} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

export function Demo({ exercise }: { exercise: Exercise }) {
  const { colors } = useTheme();
  const media = useMedia(exercise.id);
  const online = useNetworkState().isInternetReachable !== false;
  const [failedVideo, setFailedVideo] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  const clip = media?.find((m) => m.kind === 'local_video');
  const video = media?.find((m) => m.kind === 'youtube');
  const photos = media?.find((m) => m.kind === 'photo_pair');
  const showVideo = !clip && video && online && failedVideo !== video.id;
  // YouTube requires at least 200 by 200 points.
  const height = Math.max(200, Math.min(280, width * 0.55));

  return (
    <View style={{ gap: 8 }}>
      {media && (clip || showVideo || photos) && (
        <View style={[styles.frame, { height, backgroundColor: colors.control }]}>
          {clip ? (
            <Clip key={clip.id} name={clip.uri} />
          ) : showVideo ? (
            <YouTubePlayer
              key={video.id}
              videoId={video.uri}
              start={video.startSeconds}
              end={video.endSeconds}
              onError={() => setFailedVideo(video.id)}
            />
          ) : (
            <Photos photoKey={photos!.uri} name={exercise.name} />
          )}
        </View>
      )}
      {video && !clip && !showVideo && (
        <Text variant="small" quiet>
          The video cannot play right now{photos ? ', so here are the photos.' : '.'}
        </Text>
      )}
      {!clip && !video && (
        <Button icon="play" label="Find a demo" onPress={() => Linking.openURL(youTubeSearchUrl(exercise.name))} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  message: { textAlign: 'center', padding: 16 },
});
