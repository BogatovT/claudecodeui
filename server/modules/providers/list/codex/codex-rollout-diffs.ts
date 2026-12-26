import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { sessionsDb } from '@/modules/database/index.js';

/** One file of a completed patch, as Codex writes it into the session rollout. */
export type CodexRolloutFileDiff = { type: string; unified_diff: string };

// A patch's diffs sit at the end of the rollout when its live event arrives.
const ROLLOUT_TAIL_BYTES = 2 * 1024 * 1024;
const RETRY_DELAYS_MS = [0, 150, 400];

async function readTail(filePath: string): Promise<string> {
  const handle = await fsp.open(filePath, 'r');
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, ROLLOUT_TAIL_BYTES);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, size - length);
    const text = buffer.toString('utf8');
    // Drop the partial first row of a cut window.
    return size > length ? text.slice(text.indexOf('\n') + 1) : text;
  } finally {
    await handle.close();
  }
}

/** The rollout file of a Codex thread: the indexed path, or a scan of the last days' folders. */
async function findRollout(threadId: string, codexHome: string, now: Date): Promise<string | null> {
  try {
    const indexed = sessionsDb.getSessionByProviderSessionId(threadId)?.jsonl_path;
    if (indexed) return indexed;
  } catch {
    // No database (tests, a broken install): the folder scan still works.
  }
  for (let back = 0; back < 3; back += 1) {
    const day = new Date(now.getTime() - back * 86_400_000);
    const folder = path.join(
      codexHome,
      'sessions',
      String(day.getFullYear()),
      String(day.getMonth() + 1).padStart(2, '0'),
      String(day.getDate()).padStart(2, '0'),
    );
    try {
      const match = (await fsp.readdir(folder)).find((name) => name.endsWith(`-${threadId}.jsonl`));
      if (match) return path.join(folder, match);
    } catch {
      // No sessions that day.
    }
  }
  return null;
}

/** The newest completed FileChange in `text` that touched exactly `paths`. */
export function findFileChangeDiffs(text: string, paths: string[]): Record<string, CodexRolloutFileDiff> | null {
  const wanted = [...paths].sort().join('\n');
  const lines = text.split('\n');
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (!line.includes('"FileChange"')) continue;
    try {
      const item = (JSON.parse(line) as { payload?: { type?: string; item?: { type?: string; changes?: unknown } } }).payload;
      if (item?.type !== 'item_completed' || item.item?.type !== 'FileChange') continue;
      const changes = item.item.changes;
      if (!changes || typeof changes !== 'object') continue;
      if (Object.keys(changes).sort().join('\n') !== wanted) continue;
      return changes as Record<string, CodexRolloutFileDiff>;
    } catch {
      // A row still being written.
    }
  }
  return null;
}

/**
 * Used by the Codex runtime: the SDK's live `file_change` item names the files
 * but carries no diff, so the card could show neither the lines nor the
 * +/- counts until the history reloaded. Codex writes the same change with its
 * unified diffs into the session rollout; this reads them back. Null when the
 * rollout or the change cannot be found (the card then stays as before).
 */
export async function readCodexFileChangeDiffs(
  threadId: string,
  paths: string[],
  options: { codexHome?: string; now?: Date; delays?: number[] } = {},
): Promise<Record<string, CodexRolloutFileDiff> | null> {
  if (!threadId || paths.length === 0) return null;
  const codexHome = options.codexHome ?? process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex');
  for (const delay of options.delays ?? RETRY_DELAYS_MS) {
    if (delay > 0) await new Promise((resolve) => { setTimeout(resolve, delay); });
    try {
      const rollout = await findRollout(threadId, codexHome, options.now ?? new Date());
      if (!rollout) continue;
      const diffs = findFileChangeDiffs(await readTail(rollout), paths);
      if (diffs) return diffs;
    } catch {
      // Try again: Codex may still be writing the row.
    }
  }
  return null;
}
