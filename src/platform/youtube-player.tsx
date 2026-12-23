import Constants from 'expo-constants';
import { WebView } from 'react-native-webview';

import { youTubeEmbedHtml } from '@/domain/youtube';

export type YouTubeProps = { videoId: string; start: number | null; end: number | null; onError: () => void };

const appId = Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.shivdhage.workout';
/** YouTube identifies app embeds by a Referer built from the app id. */
const ORIGIN = `https://${appId.toLowerCase()}`;

export function YouTubePlayer({ videoId, start, end, onError }: YouTubeProps) {
  return (
    <WebView
      source={{ html: youTubeEmbedHtml(videoId, start, end, ORIGIN), baseUrl: ORIGIN }}
      originWhitelist={['https://*', 'about:*']}
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      scrollEnabled={false}
      onMessage={(event) => event.nativeEvent.data === 'error' && onError()}
      onError={onError}
      style={{ flex: 1, backgroundColor: '#000' }}
    />
  );
}
