import { CommandError } from './process';

/** An error whose message is safe to show to the user. */
export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 500
  ) {
    super(message);
  }
}

const KNOWN: [RegExp, string, number][] = [
  [/private video/i, 'This video is private.', 404],
  [/not a bot/i, 'YouTube is asking this server to sign in. Try again later.', 503],
  [/confirm your age|age.restricted/i, 'This video is age-restricted.', 403],
  [/members.only|join this channel/i, 'This video is for channel members only.', 403],
  [/in your country|geo.?restrict/i, "This video is not available in the server's country.", 403],
  [/premieres in|live event will begin/i, 'This video has not started yet.', 409],
  [/video unavailable|video is unavailable|has been removed/i, 'This video is unavailable.', 404],
  [/HTTP Error 429|too many requests/i, 'YouTube is rate limiting this server. Try later.', 503],
  [
    /403 Forbidden|HTTP Error 403|error 403/i,
    'YouTube refused the download. Try again, and update yt-dlp if it keeps happening.',
    502,
  ],
];

export function toUserError(err: unknown, fallback: string): UserError {
  if (err instanceof UserError) return err;
  if (err instanceof DOMException && err.name === 'TimeoutError') {
    return new UserError(
      'This took too long and was stopped. Check the internet connection of the server, or try a shorter clip.',
      504
    );
  }
  if (err instanceof CommandError) {
    if (err.message.endsWith('not found')) {
      return new UserError(`${err.message} on the server. See the README for setup.`, 500);
    }
    const known = KNOWN.find(([pattern]) => pattern.test(err.output));
    if (known) return new UserError(known[1], known[2]);
  }
  return new UserError(fallback, 500);
}

export function isTransient(err: unknown): boolean {
  return (
    err instanceof CommandError &&
    /403 Forbidden|HTTP Error (403|5\d\d)|timed out|Connection reset|IncompleteRead/i.test(
      err.output
    )
  );
}

export function logError(scope: string, err: unknown) {
  console.error(`[${scope}]`, err instanceof Error ? err.message : err);
  if (err instanceof CommandError && err.output) console.error(err.output.slice(-2000));
}
