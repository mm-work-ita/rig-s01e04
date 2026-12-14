import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DigestRow, ReadNight, RunStatus } from './types.js';

type Run = {
  at: string;
  job: string;
  owner: string | null;
  status: RunStatus;
  error?: string;
};

function isRun(value: unknown): value is Run {
  return (
    typeof value === 'object' && value !== null &&
    'at' in value && typeof value.at === 'string' && value.at.trim() !== '' &&
    'job' in value && typeof value.job === 'string' && value.job.trim() !== '' &&
    'owner' in value && (typeof value.owner === 'string' || value.owner === null) &&
    'status' in value && (value.status === 'ok' || value.status === 'retry' || value.status === 'fail') &&
    (!('error' in value) || typeof value.error === 'string')
  );
}

function parseRun(line: string): Run | null {
  try {
    const value: unknown = JSON.parse(line);
    return isRun(value) ? value : null;
  } catch {
    return null;
  }
}

export const readNight: ReadNight = (runsDir, night) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return null;
  const date = new Date(night);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== night) return null;

  const path = join(runsDir, `${night}.jsonl`);
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) return null;

  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();

  const jobs = new Map<string, DigestRow>();
  const counts = { ok: 0, retry: 0, fail: 0 };
  let badLines = 0;
  for (const line of lines) {
    const run = parseRun(line);
    if (!run) {
      badLines++;
      continue;
    }

    const { job, owner, status, at, error } = run;
    counts[status]++;
    const previous = jobs.get(job);
    jobs.set(job, {
      job,
      owner,
      runs: (previous?.runs ?? 0) + 1,
      retries: (previous?.retries ?? 0) + (status === 'retry' ? 1 : 0),
      hasFailure: status === 'fail' || previous?.hasFailure === true,
      lastStatus: status,
      lastError: error ?? previous?.lastError ?? null,
      firstAt: previous?.firstAt ?? at,
      lastAt: at,
    });
  }

  const rows = [...jobs.values()].sort((a, b) => a.job.localeCompare(b.job));
  return { rows, badLines, counts };
};
