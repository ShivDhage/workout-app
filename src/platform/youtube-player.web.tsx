import type { YouTubeProps } from './youtube-player';

export function YouTubePlayer({ videoId }: YouTubeProps) {
  return (
    <iframe src={`https://www.youtube.com/embed/${videoId}`} style={{ border: 0, width: '100%', height: '100%' }} />
  );
}
