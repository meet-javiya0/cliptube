const pad = (n: number) => String(n).padStart(2, '0');

/** 3725 -> "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatViews(count: number | null): string {
  if (count === null) return 'Views hidden';
  const text = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(count);
  return `${text} ${count === 1 ? 'view' : 'views'}`;
}

/** yt-dlp dates look like "20141110". */
export function formatUploadDate(value: string | null): string {
  const match = value?.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!match) return 'Unknown date';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1_048_576) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}
