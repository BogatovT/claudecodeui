import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { useChatCatchUp } from '@/modules/chat/hooks/useChatCatchUp';

/**
 * Back from the background, a phone shows the transcript it left. Whether that
 * is the current one could not be seen until the new messages appeared.
 */

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test('says that it reconnects, then that it reads what was missed, then for a moment that it is done', async () => {
  const { result, rerender } = renderHook(({ isDisconnected }) => useChatCatchUp(isDisconnected), {
    initialProps: { isDisconnected: false },
  });
  expect(result.current.status).toBeNull();
  rerender({ isDisconnected: true });
  expect(result.current.status).toBe('reconnecting');

  rerender({ isDisconnected: false });
  let finish: () => void = () => {};
  let read: Promise<void> = Promise.resolve();
  act(() => { read = result.current.trackRead(() => new Promise((resolve) => { finish = resolve; })); });
  expect(result.current.status).toBe('updating');
  await act(async () => { finish(); await read; });
  expect(result.current.status).toBe('updated');
  act(() => { vi.advanceTimersByTime(2_000); });
  expect(result.current.status).toBeNull();
});
