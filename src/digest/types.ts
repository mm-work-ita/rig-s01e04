export type RunStatus = 'ok' | 'retry' | 'fail';

// Use file order within each job. Owner and status come from its last valid record.
export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number; // All valid records, including retries.
  retries: number; // Records with status "retry".
  hasFailure: boolean; // Any "fail", even if a later run succeeded.
  lastStatus: RunStatus;
  lastError: string | null; // Last reported error, or null if none was reported.
  firstAt: string; // Keep both timestamps exactly as logged, including their offsets.
  lastAt: string;
};

export type NightDigest = {
  rows: DigestRow[]; // One row per job, sorted by job ascending.
  badLines: number; // Invalid records are counted and skipped. A final newline adds no record.
  counts: Record<RunStatus, number>; // Totals across all valid records.
};

// reader.ts exports readNight with this signature. A missing file or a night outside
// YYYY-MM-DD returns null. An empty file yields no rows, no bad lines and zero counts.
export type ReadNight = (runsDir: string, night: string) => NightDigest | null;
