import { spawn, type ChildProcess } from 'child_process';
import { StringDecoder } from 'string_decoder';

export class CommandError extends Error {
  constructor(
    message: string,
    readonly output: string
  ) {
    super(message);
  }
}

const OUTPUT_TAIL = 16_000;
const running = new Set<ChildProcess>();

// yt-dlp starts ffmpeg itself, so stop the whole process group, even if yt-dlp is already gone.
function killTree(child: ChildProcess) {
  if (!child.pid || !running.has(child)) return;
  try {
    if (process.platform === 'win32') child.kill('SIGKILL');
    else process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

let shuttingDown = false;

/** Runs a synchronous clean-up as soon as the server is told to stop. */
export function onShutdown(cleanUp: () => void) {
  // Next.js handles these signals too, but first waits for open connections to finish.
  for (const event of ['SIGINT', 'SIGTERM', 'exit']) process.once(event, cleanUp);
}

onShutdown(() => {
  shuttingDown = true;
  running.forEach(killTree);
});

type Options = { signal?: AbortSignal; onLine?: (line: string) => void };

/** Runs a command without a shell. Aborting the signal stops it and everything it started. */
export function run(command: string, args: string[], { signal, onLine }: Options = {}) {
  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    if (shuttingDown) return reject(new CommandError('The server is stopping', ''));

    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    running.add(child);

    let stdout = '';
    let tail = '';
    const readLines = (onText: (text: string) => void) => {
      const decoder = new StringDecoder('utf8');
      let rest = '';
      return (chunk: Buffer) => {
        const text = decoder.write(chunk);
        onText(text);
        if (!onLine) return;
        const lines = (rest + text).split(/[\r\n]+/);
        rest = lines.pop() ?? '';
        lines.forEach(onLine);
      };
    };
    child.stdout.on(
      'data',
      readLines((text) => {
        stdout += text;
      })
    );
    child.stderr.on(
      'data',
      readLines((text) => {
        tail = (tail + text).slice(-OUTPUT_TAIL);
      })
    );

    const onAbort = () => killTree(child);
    signal?.addEventListener('abort', onAbort, { once: true });
    const finish = () => {
      running.delete(child);
      signal?.removeEventListener('abort', onAbort);
    };

    child.once('error', (err: NodeJS.ErrnoException) => {
      finish();
      reject(new CommandError(err.code === 'ENOENT' ? `${command} not found` : err.message, ''));
    });
    child.once('close', (code) => {
      finish();
      if (signal?.aborted) reject(signal.reason);
      else if (code === 0) resolve(stdout);
      else reject(new CommandError(`${command} exited with code ${code}`, tail));
    });
  });
}
