import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/reader.js';

const night = '2026-10-28';

it('summarizes the real night, including its ownerless job and truncated line', () => {
  const digest = readNight('runs', night);
  expect(digest?.badLines).toBe(1);
  expect(digest?.counts).toEqual({ ok: 10, retry: 4, fail: 1 });
  expect(digest?.rows.map((row) => row.job)).toEqual([
    'digest/render', 'fixtures/refresh', 'lane/sync', 'notes/backup', 'rig/rotate-logs',
  ]);
  expect(digest?.rows[0]).toMatchObject({ owner: null, runs: 1, lastError: null });
  expect(digest?.rows[1]).toEqual({
    job: 'fixtures/refresh',
    owner: 'rook',
    runs: 4,
    retries: 3,
    lastStatus: 'ok',
    lastError: 'upstream 503',
    hasFailure: false,
    firstAt: '2026-10-29T01:30:00+01:00',
    lastAt: '2026-10-29T01:37:00+01:00',
  });
  expect(digest?.rows[3]).toMatchObject({ hasFailure: true, lastStatus: 'fail', lastError: 'quota exceeded' });
});

describe('readNight', () => {
  let dir: string;
  let file: string;
  const run = { at: '2026-10-28T22:00:00-03:00', job: 'backup', owner: 'rook', status: 'ok' };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rig-reader-'));
    file = join(dir, `${night}.jsonl`);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('distinguishes a missing file from an empty night', () => {
    expect(readNight(dir, night)).toBeNull();
    writeFileSync(file, '');
    expect(readNight(dir, night)).toEqual({ rows: [], badLines: 0, counts: { ok: 0, retry: 0, fail: 0 } });
  });

  it('reads only dated files within the runs directory', () => {
    const runs = join(dir, 'runs');
    mkdirSync(runs);
    writeFileSync(file, '');
    symlinkSync(file, join(runs, `${night}.jsonl`));
    writeFileSync(join(runs, '2026-02-30.jsonl'), '');
    expect(readNight(runs, `../${night}`)).toBeNull();
    expect(readNight(runs, night)).toBeNull();
    expect(readNight(runs, '2026-02-30')).toBeNull();
  });

  it('keeps failure history, last reported error and source offsets in file order', () => {
    const lastAt = '2026-10-28T21:59:00+01:00';
    writeFileSync(file, [
      JSON.stringify({ ...run, status: 'fail', error: 'quota' }),
      JSON.stringify({ ...run, status: 'retry', error: 'busy' }),
      JSON.stringify({ ...run, owner: null, at: lastAt }),
    ].join('\n'));
    expect(readNight(dir, night)).toEqual({
      badLines: 0,
      counts: { ok: 1, retry: 1, fail: 1 },
      rows: [{
        job: run.job, owner: null, runs: 3, retries: 1, hasFailure: true,
        lastStatus: 'ok', lastError: 'busy', firstAt: run.at, lastAt,
      }],
    });
  });

  it('counts malformed JSON, blank lines and invalid records without losing valid runs', () => {
    const bad = [
      '{', '', 'null', '[]',
      JSON.stringify({ ...run, job: ' ' }),
      JSON.stringify({ ...run, at: 0 }),
      JSON.stringify({ ...run, status: 'unknown' }),
      JSON.stringify({ ...run, owner: undefined }),
      JSON.stringify({ ...run, owner: false }),
      JSON.stringify({ ...run, error: {} }),
    ];
    writeFileSync(file, [JSON.stringify(run), ...bad, JSON.stringify(run), ''].join('\r\n'));
    expect(readNight(dir, night)).toMatchObject({
      badLines: bad.length,
      counts: { ok: 2, retry: 0, fail: 0 },
      rows: [{ job: run.job, runs: 2, retries: 0 }],
    });
  });
});
