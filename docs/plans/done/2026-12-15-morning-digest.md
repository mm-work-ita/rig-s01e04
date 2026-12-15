---
plan: morning-digest
status: done
owner: rook
opened: 2026-10-29
closed: 2026-12-15
---

# Morning digest

The night's run log is a JSONL file nobody reads. By breakfast someone has to know what ran,
what retried, what failed, and whose it was, without opening `runs/`. rig already serves the
status board; the digest is one more page on it.

Out of scope: notifications, history across nights, auth (rig only listens on localhost).

## 1. Run log reader

Read `runs/<night>.jsonl` into one row per job: job, owner, runs, retries, last status, last
error, first and last time. One JSON object per line (`at`, `job`, `status`: `ok | retry | fail`,
`owner`, optional `error`).

- A line that doesn't parse is counted, never thrown. The night still renders.
- `owner` can be `null`. Keep the row; show the owner as `—`.
- Lives in `src/digest/`. Commit `src/digest/types.ts` first (the `DigestRow` type and the
  `readNight(runsDir, night)` signature), so every part of section 2 can start against it.

Done when: reader tests pass on `runs/2026-10-28.jsonl` (5 jobs, 1 bad line).

## 2. Digest page

Four small parts. Each needs only `src/digest/types.ts` from section 1, so once that is in they
can go to four workers at once. Small, well-specified work: a cheaper model is fine here.

### 2a. Page

`GET /digest/:night` renders the rows with the usual layout: one table, sorted by job, retries of
3 or more and any `fail` marked. A night with no file returns 404; an empty file renders
"nothing ran".

Done when: `/digest/2026-10-28` renders locally.

### 2b. JSON

`GET /api/digest/:night` returns the same rows as JSON. Agents read this one; the page and the
JSON must never disagree (ADR 0001).

Done when: the JSON for 2026-10-28 has the same jobs, in the same order, as the page.

### 2c. Board link

The status board links each night on disk to its digest, with its ok / retry / fail counts beside
it.

Done when: both nights on disk link to a digest that renders.

### 2d. Route tests

Route tests for 2a and 2b: 200, 404 for a night with no file, the empty night, a night with a bad
line. Use a temp runs dir; `runs/` is read-only.

Done when: `pnpm test` is green with the new tests.

## 3. Preview for review

The reviewer reads the page from a copy, not from the lane. Run rig and save `/digest/2026-10-28` as
one HTML file, lane banner included (a command, not a browser's "save as"; the page is
self-contained, ADR 0001). Put it on your own public host, one where you can upload over it later (any bucket
or static host, ADR 0003), so it opens from a public HTTPS link. Send the reviewer the link and the
issues for this plan.

Done when: the preview link and plan issues have been sent to the reviewer, and the course has confirmed that the reviewer looked at the preview. Keep this issue open while review is pending.

## 4. Clean up

The preview carries this lane's marker on a public link (ADR 0003). Take the marker off: save the
page again with `LANE_MARKER` unset (the banner reads "no marker set") and upload it over the same
link. Move this plan to `docs/plans/done/` with its issue list.

Done when: the preview link no longer shows the lane marker.

## Issues

| Issue | Plan section | Blocked by |
| --- | --- | --- |
| [#1: Define the shared digest types and reader contract](https://github.com/mm-work-ita/rig-s01e04/issues/1) | 1 | — |
| [#2: Implement the nightly run-log reader](https://github.com/mm-work-ita/rig-s01e04/issues/2) | 1 | #1 |
| [#3: Render GET /digest/:night](https://github.com/mm-work-ita/rig-s01e04/issues/3) | 2a | #1; #2 for integration |
| [#4: Expose GET /api/digest/:night](https://github.com/mm-work-ita/rig-s01e04/issues/4) | 2b | #1; #2 and #3 for validation |
| [#5: Link available nights from the status board](https://github.com/mm-work-ita/rig-s01e04/issues/5) | 2c | #1; #2 and #3 for integration |
| [#6: Test digest HTML and JSON routes](https://github.com/mm-work-ita/rig-s01e04/issues/6) | 2d | #1; #2, #3, and #4 for validation |
| [#7: Publish the marked digest preview and request review](https://github.com/mm-work-ita/rig-s01e04/issues/7) | 3 | #2–#6; hosting and publication approval; actual reviewer response before closure |
| [#8: Remove the preview marker after review and archive the plan](https://github.com/mm-work-ita/rig-s01e04/issues/8) | 4 | #7; review received and replacement approval |

## Completion

The course confirmed that the reviewer had looked at the marked preview before cleanup.
After the student approved replacement, the same [public preview](https://ornate-truffle-9e4d30.netlify.app/)
was replaced and verified without a login on 2026-12-15. It shows "no marker set", contains no
lane marker, and retains the same digest content. The static hosting policy continues to block
scripts, frames, and objects.
