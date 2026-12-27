export type Player = { getCurrentTime: () => number; destroy: () => void };

type YouTubeApi = {
  Player: new (
    target: HTMLElement,
    options: {
      host: string;
      videoId: string;
      playerVars: Record<string, number>;
      events: { onReady: () => void; onError: () => void };
    }
  ) => Player;
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YouTubeApi> | null = null;

function loadApi(): Promise<YouTubeApi> {
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Could not load the YouTube player'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function createPlayer(
  target: HTMLElement,
  videoId: string,
  startSeconds: number,
  events: { onReady: () => void; onError: () => void }
): Promise<Player> {
  const api = await loadApi();
  return new api.Player(target, {
    host: 'https://www.youtube-nocookie.com',
    videoId,
    playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: startSeconds },
    events,
  });
}
