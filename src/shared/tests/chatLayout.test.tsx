import assert from 'node:assert/strict';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, test } from 'vitest';

import { i18n } from '@/modules/i18n';
import ChatLayoutSettingsRows from '@/modules/settings/tabs/ChatLayoutSettingsRows';
import { applyChatLayout, readChatFontSize, readChatLineHeight, readChatSidePadding, writeChatFontSize, writeChatLineHeight, writeChatSidePadding } from '@/shared/chatLayout';
import { writeUserPreference } from '@/shared/userSettings';

/**
 * Chat text size and the phone side padding are chosen in pixels next to the
 * message font. The first version offered named steps and only moved each
 * row's 12px, so "no padding" still left the transcript's own 8px; a chosen
 * padding now replaces the whole space (data-chat-side-padding in index.css).
 */

const root = () => document.documentElement;

beforeEach(() => {
  writeChatFontSize(null);
  writeChatSidePadding(null);
  writeChatLineHeight(null);
  applyChatLayout();
});

afterEach(async () => { await i18n.changeLanguage('en'); });

test('the stock layout sets nothing', () => {
  assert.equal(root().style.getPropertyValue('--chat-font-size'), '');
  assert.equal(root().style.getPropertyValue('--chat-side-padding'), '');
  assert.equal(root().hasAttribute('data-chat-side-padding'), false);
});

test('pixel values reach the page, zero padding included, and are kept in range', () => {
  writeChatFontSize(17);
  writeChatSidePadding(0);
  applyChatLayout();
  assert.equal(root().style.getPropertyValue('--chat-font-size'), '17px');
  assert.equal(root().style.getPropertyValue('--chat-side-padding'), '0px');
  assert.equal(root().hasAttribute('data-chat-side-padding'), true);

  writeChatFontSize(99);
  assert.equal(readChatFontSize(), 24);
});

test('the named steps stored by the first version are read as pixels', () => {
  writeUserPreference('chatSidePadding', 'none');
  writeUserPreference('chatFontSize', 'large');
  assert.equal(readChatSidePadding(), 0);
  assert.equal(readChatFontSize(), 16);
});

test('the sliders show pixels in Russian, store a change and reset to the stock layout', async () => {
  await i18n.changeLanguage('ru');
  render(<ChatLayoutSettingsRows />);
  const padding = screen.getByLabelText('Боковые отступы на телефоне') as HTMLInputElement;
  assert.equal(padding.value, '20');
  assert.ok(screen.getAllByText('20 px').length > 0);

  fireEvent.change(padding, { target: { value: '4' } });
  assert.equal(readChatSidePadding(), 4);
  assert.ok(screen.getByText('4 px'));

  fireEvent.click(screen.getAllByRole('button', { name: 'Сбросить' })[2]);
  assert.equal(readChatSidePadding(), null);
});

test('line spacing reaches the page, is kept in range, and its slider reads in the reader\'s language', async () => {
  writeChatLineHeight(1.3);
  applyChatLayout();
  assert.equal(root().style.getPropertyValue('--chat-line-height'), '1.3');
  writeChatLineHeight(3);
  assert.equal(readChatLineHeight(), 1.8);

  writeChatLineHeight(null);
  applyChatLayout();
  assert.equal(root().style.getPropertyValue('--chat-line-height'), '');

  await i18n.changeLanguage('ru');
  render(<ChatLayoutSettingsRows />);
  const slider = screen.getByLabelText('Межстрочный интервал') as HTMLInputElement;
  assert.equal(slider.value, '1.71');
  // A browser rounds the thumb to the step, so the stock value has to be on one.
  const steps = (Number(slider.value) - Number(slider.min)) / Number(slider.step);
  assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `${steps} steps`);
  fireEvent.change(slider, { target: { value: '1.35' } });
  assert.equal(readChatLineHeight(), 1.35);
  assert.ok(screen.getByText('1,35'));
});
