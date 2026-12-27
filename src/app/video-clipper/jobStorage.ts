import type { ClipJob, JobState } from './useClipJobs';

const PREFIX = 'cliptube.job.';
const MAX_SAVED = 100;

const isActive = (job: ClipJob) => job.state.status === 'queued' || job.state.status === 'working';

/**
 * Saves only the jobs that changed, each under its own name, so that several tabs do not
 * overwrite each other. Running jobs belong to one tab and are kept in its session storage.
 */
export function saveChanges(before: ClipJob[], after: ClipJob[]) {
  const unchanged = new Set(before);
  const keys = new Set(after.map((job) => job.key));
  try {
    for (const job of before) {
      if (keys.has(job.key)) continue;
      localStorage.removeItem(PREFIX + job.key);
      sessionStorage.removeItem(PREFIX + job.key);
    }
    for (const job of after) {
      if (unchanged.has(job)) continue;
      const [target, other] = isActive(job)
        ? [sessionStorage, localStorage]
        : [localStorage, sessionStorage];
      target.setItem(PREFIX + job.key, JSON.stringify(job));
      other.removeItem(PREFIX + job.key);
    }
  } catch {
    // Storage can be full or turned off. The list then simply isn't remembered.
  }
}

function readAll(storage: Storage): ClipJob[] {
  const jobs: ClipJob[] = [];
  for (const name of Object.keys(storage).filter((key) => key.startsWith(PREFIX))) {
    try {
      const job = JSON.parse(storage.getItem(name) ?? '') as ClipJob;
      if (job.key && job.task.request && job.state.status) jobs.push(job);
    } catch {
      storage.removeItem(name);
    }
  }
  return jobs;
}

/** The state a saved job has now that the page was loaded again. */
async function currentState(state: JobState): Promise<JobState> {
  if (state.status === 'error') return state;
  if (state.status !== 'ready') {
    return { status: 'error', message: 'Stopped because the page was closed. Try again.' };
  }
  const response = await fetch(`/api/clips/${state.id}`, { method: 'HEAD' }).catch(() => null);
  if (response?.status !== 404) return state;
  return { status: 'error', message: 'This clip has expired. Create it again.' };
}

export async function loadJobs(): Promise<ClipJob[]> {
  try {
    const saved = [...readAll(sessionStorage), ...readAll(localStorage)].sort((a, b) =>
      a.key < b.key ? 1 : -1
    );
    saveChanges(saved.slice(MAX_SAVED), []);
    return await Promise.all(
      saved
        .slice(0, MAX_SAVED)
        .map(async (job) => ({ ...job, state: await currentState(job.state) }))
    );
  } catch {
    return [];
  }
}
