import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const night = '2026-10-28';
const config = (runsDir: string) => ({
  adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir,
});

describe('digest routes', () => {
  let runsDir: string;

  afterEach(() => {
    if (runsDir) rmSync(runsDir, { recursive: true, force: true });
  });

  function makeRunsDir() {
    runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-routes-'));
    return runsDir;
  }

  it('serves the sample night as HTML and JSON with matching sorted jobs', async () => {
    const dir = makeRunsDir();
    const sample = readFileSync(new URL('../runs/2026-10-28.jsonl', import.meta.url), 'utf8');
    writeFileSync(join(dir, `${night}.jsonl`), sample);
    const app = createApp(config(dir));

    const [page, api] = await Promise.all([
      app.request(`/digest/${night}`), app.request(`/api/digest/${night}`),
    ]);
    const html = await page.text();
    const digest = await api.json();
    expect(page.status).toBe(200);
    expect(api.status).toBe(200);
    expect(html).toContain('1 invalid line');
    expect((digest as { badLines: number }).badLines).toBe(1);
    expect((digest as { counts: object }).counts).toEqual({ ok: 10, retry: 4, fail: 1 });
    const jobs = (digest as { rows: { job: string }[] }).rows.map((row) => row.job);
    expect(jobs).toEqual(['digest/render', 'fixtures/refresh', 'lane/sync', 'notes/backup', 'rig/rotate-logs']);
    expect(jobs.every((job, index) => html.indexOf(job) < (index + 1 < jobs.length ? html.indexOf(jobs[index + 1]) : Infinity))).toBe(true);
    expect(html).toContain('—');
    expect(html).toContain('2026-10-29T01:30:00+01:00');
    expect(html).toContain('2026-10-29T01:37:00+01:00');
    expect(html).toContain('<strong class="warn">3</strong>');
    expect(html).toContain('<strong class="warn">fail</strong>');
  });

  it('returns 404 for a night with no file from both routes', async () => {
    const app = createApp(config(makeRunsDir()));
    expect((await app.request(`/digest/${night}`)).status).toBe(404);
    expect((await app.request(`/api/digest/${night}`)).status).toBe(404);
  });

  it('renders an empty night', async () => {
    const dir = makeRunsDir();
    writeFileSync(join(dir, `${night}.jsonl`), '');
    const app = createApp(config(dir));
    const [page, api] = await Promise.all([
      app.request(`/digest/${night}`), app.request(`/api/digest/${night}`),
    ]);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('nothing ran');
    expect(await api.json()).toEqual({ rows: [], badLines: 0, counts: { ok: 0, retry: 0, fail: 0 } });
  });

  it('keeps valid rows when a line is malformed and escapes log content in HTML', async () => {
    const dir = makeRunsDir();
    const logLines = [
      JSON.stringify({ at: '2026-10-28T22:00:00-03:00', job: '<img src=x onerror=alert(1)>', owner: null, status: 'ok' }),
      '{malformed',
    ];
    writeFileSync(join(dir, `${night}.jsonl`), logLines.join('\n'));
    const app = createApp(config(dir));
    const [page, api] = await Promise.all([
      app.request(`/digest/${night}`), app.request(`/api/digest/${night}`),
    ]);
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain('1 invalid line');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(await api.json()).toMatchObject({ badLines: 1, rows: [{ job: '<img src=x onerror=alert(1)>', owner: null }] });
  });

  it('flags a job that recovered after a failure', async () => {
    const dir = makeRunsDir();
    const records = [
      { at: '2026-10-28T22:00:00-03:00', job: 'recovered', owner: 'rook', status: 'fail' },
      { at: '2026-10-28T22:01:00-03:00', job: 'recovered', owner: 'rook', status: 'ok' },
    ];
    writeFileSync(join(dir, `${night}.jsonl`), records.map((record) => JSON.stringify(record)).join('\n'));
    const app = createApp(config(dir));
    const [page, api] = await Promise.all([
      app.request(`/digest/${night}`), app.request(`/api/digest/${night}`),
    ]);
    expect(await api.json()).toMatchObject({ rows: [{ job: 'recovered', lastStatus: 'ok', hasFailure: true }] });
    expect(await page.text()).toContain('<strong class="warn">recovered</strong>');
  });
});
