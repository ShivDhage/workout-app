const ID = /^[\w-]{11}$/;

/** Returns the video id from a pasted YouTube link or id, or null. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;
  const match = text.match(
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)(\/[^?#]*)?(\?[^#]*)?/i,
  );
  if (!match) return null;
  const path = match[1] ?? '';
  const query = match[2] ?? '';
  const fromQuery = query.match(/[?&]v=([\w-]{11})(?:&|$)/)?.[1];
  if (fromQuery) return fromQuery;
  const fromPath = /youtu\.be/i.test(text)
    ? path.match(/^\/([\w-]{11})\/?$/)?.[1]
    : path.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})\/?$/)?.[1];
  return fromPath ?? null;
}

/** Accepts "90", "1:30" or "1:02:03". Empty or invalid gives null. */
export function parseTime(input: string): number | null {
  const text = input.trim();
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(text)) return null;
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function youTubeSearchUrl(exerciseName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exerciseName} proper form`)}`;
}

/** The embed page. YouTube needs a Referer, which the WebView takes from this origin. */
export function youTubeEmbedHtml(id: string, start: number | null, end: number | null, origin: string): string {
  if (!ID.test(id)) throw new Error('Invalid video id');
  const vars = JSON.stringify({ playsinline: 1, rel: 0, origin, start: start ?? undefined, end: end ?? undefined });
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body,#player{margin:0;width:100%;height:100%;background:#000}</style></head><body><div id="player"></div>
<script src="https://www.youtube.com/iframe_api" onerror="send('error')"></script><script>
function send(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(m)}
function onYouTubeIframeAPIReady(){new YT.Player('player',{videoId:'${id}',width:'100%',height:'100%',playerVars:${vars},events:{onError:function(){send('error')}}})}
</script></body></html>`;
}
