import { createStore } from "./store";

export interface BackgroundJob {
  id: string;
  title: string;
  startedAt: number;
  /** How long the job runs before it is ready. */
  durationMs: number;
  /** What the job found, sent into the chat when the person collects it. */
  summary: string;
  /** The chat it was started from. */
  threadId: string;
  failed?: boolean;
  collected?: boolean;
}

/** Work the assistant handed off to run while the person keeps chatting. */
export const backgroundJobs = createStore<readonly BackgroundJob[]>([]);

export function startBackgroundJob(job: Omit<BackgroundJob, "startedAt">) {
  backgroundJobs.set((jobs) =>
    jobs.some((entry) => entry.id === job.id)
      ? jobs
      : [...jobs, { ...job, startedAt: Date.now() }],
  );
}

export function collectBackgroundJob(id: string) {
  backgroundJobs.set((jobs) =>
    jobs.map((job) => (job.id === id ? { ...job, collected: true } : job)),
  );
}
