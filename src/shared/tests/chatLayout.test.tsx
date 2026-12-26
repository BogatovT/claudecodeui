import assert from 'node:assert/strict';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, test } from 'vitest';

import { i18n } from '@/modules/i18n';
import ChatLayoutSettingsRows from '@/modules/settings/tabs/ChatLayoutSettingsRows';
import { applyChatLayout, readChatFontSize, writeChatFontSize, writeChatSidePadding } from '@/shared/chatLayout';

/**
 * Chat text size and the phone side padding are chosen in Settings next to
 * the message font and reach the page as two CSS variables, leaving the
 * layout itself alone. The code editor's "Font Size" never touched the chat.
 */

const root = () => document.documentElement.style;

beforeEach(() => {
  writeChatFontSize('default');
  writeChatSidePadding('default');
  applyChatLayout();
});

afterEach(async () => { await i18n.changeLanguage('en'); });

test('the defaults leave the stock layout untouched', () => {
  assert.equal(root().getPropertyValue('--chat-font-size'), '');
  assert.equal(root().getPropertyValue('--chat-side-padding'), '');
});

test('a choice becomes the CSS variables, and an unknown stored value falls back', () => {
  writeChatFontSize('large');
  writeChatSidePadding('none');
  applyChatLayout();
  assert.equal(root().getPropertyValue('--chat-font-size'), '1rem');
  assert.equal(root().getPropertyValue('--chat-side-padding'), '0px');

  writeChatFontSize('gigantic' as never);
  assert.equal(readChatFontSize(), 'default');
});

test('the settings rows show both choices in Russian and store a change', async () => {
  await i18n.changeLanguage('ru');
  render(<ChatLayoutSettingsRows />);
  const size = screen.getByLabelText('Размер текста') as HTMLSelectElement;
  const padding = screen.getByLabelText('Боковые отступы на телефоне') as HTMLSelectElement;
  assert.ok(screen.getByRole('option', { name: 'Крупный' }));
  fireEvent.change(padding, { target: { value: 'narrow' } });
  fireEvent.change(size, { target: { value: 'small' } });
  applyChatLayout();
  assert.equal(root().getPropertyValue('--chat-side-padding'), '6px');
  assert.equal(root().getPropertyValue('--chat-font-size'), '0.8125rem');
});
