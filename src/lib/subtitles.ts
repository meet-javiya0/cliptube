type Json3Event = {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: { utf8?: string }[];
};

function srtTime(ms: number): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  const total = Math.round(ms);
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(total % 1000, 3)}`;
}

/** Converts YouTube "json3" captions to SRT, keeping only the clip and shifting it to zero. */
export function json3ToSrt(
  source: string,
  startSeconds: number,
  endSeconds: number,
  auto: boolean
): string {
  const events = (JSON.parse(source) as { events?: Json3Event[] }).events ?? [];
  const startMs = startSeconds * 1000;
  const endMs = endSeconds * 1000;

  const cues = events
    .map((e) => ({
      from: e.tStartMs ?? 0,
      to: (e.tStartMs ?? 0) + (e.dDurationMs ?? 0),
      text: (e.segs ?? [])
        .map((s) => s.utf8 ?? '')
        .join('')
        .trim(),
    }))
    .filter((c) => c.text);

  // Auto captions overlap the next line on purpose; end each cue when the next one starts.
  return cues
    .map((c, i) => (auto ? { ...c, to: Math.min(c.to, cues[i + 1]?.from ?? Infinity) } : c))
    .filter((c) => c.to > startMs && c.from < endMs && c.to > c.from)
    .map((c, i) => {
      const from = srtTime(Math.max(c.from, startMs) - startMs);
      const to = srtTime(Math.min(c.to, endMs) - startMs);
      return `${i + 1}\n${from} --> ${to}\n${c.text}\n`;
    })
    .join('\n');
}
