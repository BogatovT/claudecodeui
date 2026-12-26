import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { CodexSessionsProvider } from '@/modules/providers/list/codex/codex-sessions.provider.js';
import { findFileChangeDiffs, readCodexFileChangeDiffs } from '@/modules/providers/list/codex/codex-rollout-diffs.js';

/**
 * Codex's live `file_change` item names the files a patch touched but carries
 * no diff, so the card had neither lines nor +/- counts until a reload. The
 * same change sits in the session rollout with its unified diffs.
 */

const THREAD = '01a29404-d8a7-76f1-976f-a359279351d4';
const diff = '@@ -1,2 +1,3 @@\n keep\n-old line\n+new line\n+added line\n';
const completed = (changes: Record<string, unknown>) => JSON.stringify({
  timestamp: '2026-12-26T10:00:00.000Z',
  type: 'event_msg',
  payload: { type: 'item_completed', thread_id: THREAD, item: { type: 'FileChange', id: 'exec-1', changes } },
});

test('the newest completed change of exactly those files is found', () => {
  const text = [
    completed({ '/repo/a.ts': { type: 'update', unified_diff: 'older' } }),
    completed({ '/repo/b.ts': { type: 'update', unified_diff: 'other file' } }),
    completed({ '/repo/a.ts': { type: 'update', unified_diff: diff } }),
  ].join('\n');
  assert.equal(findFileChangeDiffs(text, ['/repo/a.ts'])?.['/repo/a.ts'].unified_diff, diff);
  assert.equal(findFileChangeDiffs(text, ['/repo/c.ts']), null);
});

test('the rollout is found in the day folder by thread id when it is not indexed yet', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'codex-rollout-diffs-'));
  try {
    const folder = path.join(home, 'sessions', '2026', '12', '26');
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, `rollout-2026-12-26T09-00-00-${THREAD}.jsonl`), `${completed({ '/repo/a.ts': { type: 'update', unified_diff: diff } })}\n`);
    const found = await readCodexFileChangeDiffs(THREAD, ['/repo/a.ts'], { codexHome: home, now: new Date(2026, 11, 26, 12), delays: [0] });
    assert.equal(found?.['/repo/a.ts'].unified_diff, diff);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('a live file change with its diff becomes an Edit card with both sides', () => {
  const rows = new CodexSessionsProvider().normalizeMessage({
    type: 'item',
    itemType: 'file_change',
    itemId: 'item_7',
    status: 'completed',
    changes: [{ path: '/repo/a.ts', kind: 'update' }, { path: '/repo/new.ts', kind: 'add' }],
    diffs: {
      '/repo/a.ts': { type: 'update', unified_diff: diff },
      '/repo/new.ts': { type: 'add', unified_diff: '@@ -0,0 +1 @@\n+hello\n' },
    },
  }, 'thread-1');

  assert.equal(rows[0].toolName, 'Edit');
  assert.deepEqual(rows[0].toolInput, { file_path: '/repo/a.ts', old_string: 'keep\nold line', new_string: 'keep\nnew line\nadded line' });
  assert.equal(rows[1].toolName, 'Write');
  assert.deepEqual(rows[1].toolInput, { file_path: '/repo/new.ts', content: 'hello' });
});
