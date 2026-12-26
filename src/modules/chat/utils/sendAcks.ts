/**
 * Sends waiting for the server's `chat_send_received`.
 *
 * Used by useChatComposerState (arms a wait for each send) and
 * useChatRealtimeHandlers (settles it when the confirmation arrives). A phone
 * that loses its network keeps the socket "open" for a while, and a frame sent
 * into it is gone without an error; the missing confirmation is the only sign.
 */
const pending = new Map<string, ReturnType<typeof setTimeout>>();
/** Given up on, but the confirmation may still come (a slow network, not a lost one). */
const overdue = new Map<string, () => void>();

/** How long a send may go unconfirmed before the composer says so. */
export const SEND_ACK_TIMEOUT_MS = 8000;

export function createClientRequestId(): string {
  return `send-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Calls `onTimeout` unless `confirmSendAck(id)` comes first. What `onTimeout`
 * returns is called if the confirmation comes after all.
 */
export function expectSendAck(id: string, onTimeout: () => (() => void) | void, timeoutMs = SEND_ACK_TIMEOUT_MS): void {
  // The same id again is a repeat of that send: the earlier wait is over.
  clearTimeout(pending.get(id));
  overdue.delete(id);
  pending.set(id, setTimeout(() => {
    pending.delete(id);
    const onLateAck = onTimeout();
    if (onLateAck) overdue.set(id, onLateAck);
  }, timeoutMs));
}

export function confirmSendAck(id: unknown): void {
  if (typeof id !== 'string') return;
  clearTimeout(pending.get(id));
  pending.delete(id);
  const onLateAck = overdue.get(id);
  overdue.delete(id);
  onLateAck?.();
}
