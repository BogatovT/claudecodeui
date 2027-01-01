import { useCallback, useEffect, useState } from 'react';

/** What the chat says about whether it is up to date; null while there is nothing to say. */
export type ChatCatchUpStatus = 'reconnecting' | 'updating' | 'updated' | null;

/** How long "up to date" stays on screen. */
const UPDATED_NOTICE_MS = 2_000;

/**
 * Used by ChatInterface: after a lost connection (a phone that was in the
 * background, above all) tells an old transcript from one that is current. It
 * follows the socket, then the read of what was missed (`trackRead`), and says
 * for a moment that the chat is up to date.
 */
export function useChatCatchUp(isDisconnected: boolean) {
  const [readsGoingOn, setReadsGoingOn] = useState(0);
  const [wasJustUpdated, setWasJustUpdated] = useState(false);

  const trackRead = useCallback(async (read: () => Promise<void>) => {
    setReadsGoingOn((count) => count + 1);
    try {
      await read();
      setWasJustUpdated(true);
    } finally {
      setReadsGoingOn((count) => count - 1);
    }
  }, []);

  useEffect(() => {
    if (!wasJustUpdated || readsGoingOn > 0) return undefined;
    const timer = setTimeout(() => setWasJustUpdated(false), UPDATED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [readsGoingOn, wasJustUpdated]);

  let status: ChatCatchUpStatus = wasJustUpdated ? 'updated' : null;
  if (readsGoingOn > 0) status = 'updating';
  if (isDisconnected) status = 'reconnecting';
  return { status, trackRead };
}
