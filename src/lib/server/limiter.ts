import { UserError } from './errors';

/** Runs at most `limit` tasks at once and lets at most `maxQueue` wait. */
export class Limiter {
  private active = 0;
  private queue: (() => void)[] = [];

  constructor(
    private readonly limit: number,
    private readonly maxQueue: number
  ) {}

  get isFull() {
    return this.active >= this.limit && this.queue.length >= this.maxQueue;
  }

  async run<T>(task: () => Promise<T>, signal: AbortSignal, onQueued?: () => void): Promise<T> {
    signal.throwIfAborted();
    if (this.active < this.limit) {
      this.active++;
    } else {
      if (this.isFull) throw new UserError('The server is busy. Try again in a minute.', 429);
      onQueued?.();
      // The finishing task hands its slot over, so `active` stays the same.
      await new Promise<void>((resolve, reject) => {
        const start = () => {
          signal.removeEventListener('abort', cancel);
          resolve();
        };
        const cancel = () => {
          this.queue = this.queue.filter((next) => next !== start);
          reject(signal.reason);
        };
        signal.addEventListener('abort', cancel, { once: true });
        this.queue.push(start);
      });
    }
    try {
      return await task();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.active--;
    }
  }
}
