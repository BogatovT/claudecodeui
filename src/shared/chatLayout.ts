import { readUserPreference, writeUserPreference } from '@/shared/userSettings';

/**
 * The size of chat text and the side padding of the transcript, chosen in
 * Settings next to the message font.
 *
 * Shared because the settings dialog writes them and the chat applies them.
 * Both become CSS variables on the root element (read by index.css), so the
 * layout itself stays as it is and only these two values move.
 */

export const CHAT_FONT_SIZES = ['small', 'default', 'large', 'xlarge'] as const;
export type ChatFontSize = (typeof CHAT_FONT_SIZES)[number];

/** Message text size; `default` is the prose-sm size the chat always had. */
const FONT_SIZE_CSS: Record<ChatFontSize, string | null> = {
  small: '0.8125rem',
  default: null,
  large: '1rem',
  xlarge: '1.125rem',
};

export const CHAT_SIDE_PADDINGS = ['default', 'narrow', 'minimal', 'none'] as const;
export type ChatSidePadding = (typeof CHAT_SIDE_PADDINGS)[number];

/** Side padding of messages and the composer on phones; `default` keeps the stock 12px / 8px. */
const SIDE_PADDING_CSS: Record<ChatSidePadding, string | null> = {
  default: null,
  narrow: '6px',
  minimal: '2px',
  none: '0px',
};

const FONT_SIZE_VARIABLE = '--chat-font-size';
const SIDE_PADDING_VARIABLE = '--chat-side-padding';

const pick = <T extends string>(values: readonly T[], stored: unknown, fallback: T): T => (
  typeof stored === 'string' && (values as readonly string[]).includes(stored) ? stored as T : fallback
);

/** The stored text size; `default` when never chosen or unknown. */
export function readChatFontSize(): ChatFontSize {
  return pick(CHAT_FONT_SIZES, readUserPreference<unknown>('chatFontSize', 'default'), 'default');
}

export function writeChatFontSize(value: ChatFontSize): void {
  writeUserPreference('chatFontSize', value);
}

/** The stored side padding; `default` when never chosen or unknown. */
export function readChatSidePadding(): ChatSidePadding {
  return pick(CHAT_SIDE_PADDINGS, readUserPreference<unknown>('chatSidePadding', 'default'), 'default');
}

export function writeChatSidePadding(value: ChatSidePadding): void {
  writeUserPreference('chatSidePadding', value);
}

const setVariable = (name: string, value: string | null) => {
  if (value) document.documentElement.style.setProperty(name, value);
  else document.documentElement.style.removeProperty(name);
};

/** Puts both choices on the page, or takes them off for the defaults. Called by useChatFontFamily. */
export function applyChatLayout(): void {
  setVariable(FONT_SIZE_VARIABLE, FONT_SIZE_CSS[readChatFontSize()]);
  setVariable(SIDE_PADDING_VARIABLE, SIDE_PADDING_CSS[readChatSidePadding()]);
}
