import { readUserPreference, writeUserPreference } from '@/shared/userSettings';

/**
 * The size of chat text and the side padding of the transcript on phones,
 * chosen in Settings next to the message font, both in pixels.
 *
 * Shared because the settings dialog writes them and the chat applies them.
 * Both become CSS variables on the root element (read by index.css), so the
 * layout itself stays as it is and only these values move. `null` means the
 * stock layout.
 */

/** Message text size: prose-sm, what the chat always had, is 14px. */
export const CHAT_FONT_SIZE_RANGE = { min: 11, max: 24, stock: 14 } as const;

/**
 * Side space on a phone between the screen edge and the messages (and the
 * input). Stock: the transcript's own 8px plus each row's 12px, and 8px for
 * the input.
 */
export const CHAT_SIDE_PADDING_RANGE = { min: 0, max: 32, stock: 20 } as const;

/** Line spacing of message text, as a multiple of the size; prose-sm's own is 1.71. */
export const CHAT_LINE_HEIGHT_RANGE = { min: 1.2, max: 1.8, step: 0.05, stock: 1.71 } as const;

// What the first version of these settings stored (named steps).
const LEGACY_FONT_SIZES: Record<string, number | null> = { small: 13, default: null, large: 16, xlarge: 18 };
const LEGACY_SIDE_PADDINGS: Record<string, number | null> = { default: null, narrow: 6, minimal: 2, none: 0 };

const FONT_SIZE_VARIABLE = '--chat-font-size';
const SIDE_PADDING_VARIABLE = '--chat-side-padding';
const LINE_HEIGHT_VARIABLE = '--chat-line-height';
/** Set on <html> while a side padding is chosen; index.css hands the whole padding to it. */
const SIDE_PADDING_ATTRIBUTE = 'data-chat-side-padding';

const readPixels = (
  stored: unknown,
  legacy: Record<string, number | null>,
  range: { min: number; max: number },
): number | null => {
  if (typeof stored === 'string' && stored in legacy) return legacy[stored];
  const value = typeof stored === 'number' ? stored : typeof stored === 'string' ? Number(stored) : Number.NaN;
  if (!Number.isFinite(value)) return null;
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
};

/** The chosen text size in px, or null for the stock size. */
export function readChatFontSize(): number | null {
  return readPixels(readUserPreference<unknown>('chatFontSize', null), LEGACY_FONT_SIZES, CHAT_FONT_SIZE_RANGE);
}

/** Stores a text size in px; null returns to the stock size. */
export function writeChatFontSize(value: number | null): void {
  writeUserPreference('chatFontSize', value === null ? null : readPixels(value, {}, CHAT_FONT_SIZE_RANGE));
}

/** The chosen side padding in px, or null for the stock padding. */
export function readChatSidePadding(): number | null {
  return readPixels(readUserPreference<unknown>('chatSidePadding', null), LEGACY_SIDE_PADDINGS, CHAT_SIDE_PADDING_RANGE);
}

/** Stores a side padding in px; null returns to the stock padding. */
export function writeChatSidePadding(value: number | null): void {
  writeUserPreference('chatSidePadding', value === null ? null : readPixels(value, {}, CHAT_SIDE_PADDING_RANGE));
}

/** The chosen line spacing (a multiple of the text size), or null for the stock spacing. */
export function readChatLineHeight(): number | null {
  const stored = readUserPreference<unknown>('chatLineHeight', null);
  const value = typeof stored === 'number' ? stored : typeof stored === 'string' ? Number(stored) : Number.NaN;
  if (!Number.isFinite(value)) return null;
  const clamped = Math.min(CHAT_LINE_HEIGHT_RANGE.max, Math.max(CHAT_LINE_HEIGHT_RANGE.min, value));
  return Math.round(clamped * 100) / 100;
}

/** Stores a line spacing; null returns to the stock spacing. */
export function writeChatLineHeight(value: number | null): void {
  if (value === null) {
    writeUserPreference('chatLineHeight', null);
    return;
  }
  const clamped = Math.min(CHAT_LINE_HEIGHT_RANGE.max, Math.max(CHAT_LINE_HEIGHT_RANGE.min, value));
  writeUserPreference('chatLineHeight', Math.round(clamped * 100) / 100);
}

/** Puts the choices on the page, or takes them off for the stock layout. Called by useChatFontFamily. */
export function applyChatLayout(): void {
  const root = document.documentElement;
  const fontSize = readChatFontSize();
  if (fontSize === null) root.style.removeProperty(FONT_SIZE_VARIABLE);
  else root.style.setProperty(FONT_SIZE_VARIABLE, `${fontSize}px`);

  const lineHeight = readChatLineHeight();
  if (lineHeight === null) root.style.removeProperty(LINE_HEIGHT_VARIABLE);
  else root.style.setProperty(LINE_HEIGHT_VARIABLE, String(lineHeight));

  const sidePadding = readChatSidePadding();
  if (sidePadding === null) {
    root.style.removeProperty(SIDE_PADDING_VARIABLE);
    root.removeAttribute(SIDE_PADDING_ATTRIBUTE);
  } else {
    root.style.setProperty(SIDE_PADDING_VARIABLE, `${sidePadding}px`);
    root.setAttribute(SIDE_PADDING_ATTRIBUTE, '');
  }
}
