/**
 * Sends waiting for the server's `chat_send_received`.
 *
 * Used by useChatComposerState (arms a wait for each send) and
 * useChatRealtimeHandlers (settles it when the confirmation arrives). A phone
 * that loses its network keeps the socket "open" for a while, and a frame sent
 * into it is gone without an error; the missing confirmation is the only sign.
 */
const pending = new Map<string, ReturnType<typeof setTimeout>>();

/** How long a send may go unconfirmed before the composer says so. */
export const SEND_ACK_TIMEOUT_MS = 8000;

export function createClientRequestId(): string {
  return `send-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Calls `onTimeout` unless `confirmSendAck(id)` comes first. */
export function expectSendAck(id: string, onTimeout: () => void, timeoutMs = SEND_ACK_TIMEOUT_MS): void {
  const timer = setTimeout(() => {
    pending.delete(id);
    onTimeout();
  }, timeoutMs);
  pending.set(id, timer);
}

export function confirmSendAck(id: unknown): void {
  if (typeof id !== 'string') return;
  const timer = pending.get(id);
  if (timer) {
    clearTimeout(timer);
    pending.delete(id);
  }
}
