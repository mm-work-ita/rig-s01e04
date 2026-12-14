import type { NightDigest } from '../digest/types.js';

const emDash = '—';

export function DigestPage({ night, digest }: { night: string; digest: NightDigest }) {
  return (
    <>
      <h1>digest · {night}</h1>
      <p>
        runs: {digest.counts.ok} ok · {digest.counts.retry} retry · {digest.counts.fail} fail
        {digest.badLines > 0 ? <> · <span class="warn">{digest.badLines} invalid {digest.badLines === 1 ? 'line' : 'lines'}</span></> : null}
      </p>
      {digest.rows.length === 0 ? (
        <p class="mute">nothing ran</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>job</th><th>owner</th><th>runs</th><th>retries</th><th>last status</th>
              <th>last error</th><th>first at</th><th>last at</th>
            </tr>
          </thead>
          <tbody>
            {digest.rows.map((row) => {
              const flagged = row.retries >= 3 || row.hasFailure;
              return (
                <tr>
                  <td>{flagged ? <strong class="warn">{row.job}</strong> : row.job}</td>
                  <td>{row.owner ?? emDash}</td>
                  <td>{row.runs}</td>
                  <td>{row.retries >= 3 ? <strong class="warn">{row.retries}</strong> : row.retries}</td>
                  <td>{row.hasFailure ? <strong class="warn">{row.lastStatus}</strong> : row.lastStatus}</td>
                  <td>{row.lastError ?? emDash}</td>
                  <td>{row.firstAt}</td>
                  <td>{row.lastAt}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
