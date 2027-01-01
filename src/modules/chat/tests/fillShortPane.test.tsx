import assert from 'node:assert/strict';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, test, vi } from 'vitest';

import { useChatSessionState } from '@/modules/chat/hooks/useChatSessionState';
import type { NormalizedMessage, Project, ProjectSession } from '@/shared/types';

/**
 * A page of tool calls folds into a few rows that do not fill the screen. The
 * chat asked to scroll up for more, but nothing scrolled, so the older
 * messages never came.
 */

const SESSION = { id: 'session-short' } as ProjectSession;
const project = { projectId: 'p', path: '/r', fullPath: '/r', displayName: 'R' } as Project;
const row = (index: number) => ({
  id: `m-${index}`, kind: 'text', role: 'user', provider: 'claude', sessionId: SESSION.id,
  content: `message ${index}`, timestamp: new Date(Date.UTC(2027, 0, 1, 0, index)).toISOString(),
} as NormalizedMessage);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test('older pages are loaded until the chat can be scrolled', async () => {
  // Each message is a 40 px row; the pane is 500 px high.
  let messages = [row(100), row(101), row(102)];
  const element = document.createElement('div');
  Object.defineProperty(element, 'clientHeight', { get: () => 500 });
  Object.defineProperty(element, 'scrollHeight', { get: () => Math.max(500, messages.length * 40) });

  const slot = () => ({ fetchedAt: 1, status: 'idle' as const, total: 100, hasMore: true, offset: messages.length });
  const fetchMore = vi.fn(async () => {
    messages = [...Array.from({ length: 8 }, (_, index) => row(100 - messages.length * 8 + index)), ...messages];
    return { slot: slot(), prependedCount: 8 };
  });
  const store = {
    fetchFromServer: async () => slot(),
    fetchMore,
    appendRealtime: () => {},
    refreshLatestFromServer: async () => ({ slot: slot(), applied: true, changed: false, deferred: false }),
    setActiveSession: () => {},
    getMessages: () => messages,
    getSessionSlot: () => undefined,
    isStale: () => false,
  };

  renderHook(() => {
    const state = useChatSessionState({
      isActive: true,
      selectedProject: project,
      selectedSession: SESSION,
      ws: null,
      sendMessage: () => {},
      statusCheckSentAtRef: { current: new Map() },
      lastSeqRef: { current: new Map() },
      sessionStore: store as never,
    });
    (state.scrollContainerRef as { current: HTMLDivElement | null }).current = element;
    return state;
  });
  // One step at a time: what a step changes is rendered when it ends.
  for (let step = 0; step < 20; step += 1) {
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
  }

  // 3 rows, then 11, then 19: 760 px is enough to scroll, and no more is read.
  assert.equal(fetchMore.mock.calls.length, 2);
});
