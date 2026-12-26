import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import SettingsRow from '@/modules/settings/SettingsRow';
import {
  CHAT_FONT_SIZES,
  CHAT_SIDE_PADDINGS,
  readChatFontSize,
  readChatSidePadding,
  writeChatFontSize,
  writeChatSidePadding,
} from '@/shared/chatLayout';
import type { ChatFontSize, ChatSidePadding } from '@/shared/chatLayout';
import { subscribeToUserPreferences } from '@/shared/userSettings';

const SELECT_CLASS = 'w-full touch-manipulation rounded-lg border border-input bg-card p-2.5 text-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary sm:w-56';

/**
 * Rendered by AppearanceSettingsTab next to the message font: the size of
 * chat text and the side padding of the transcript on phones. The stock
 * layout stays as it is; these only move two values (shared/chatLayout).
 */
export default function ChatLayoutSettingsRows() {
  const { t } = useTranslation('settings');
  const fontSize = useSyncExternalStore(subscribeToUserPreferences, readChatFontSize);
  const sidePadding = useSyncExternalStore(subscribeToUserPreferences, readChatSidePadding);
  const sizeLabel = t('appearanceSettings.chatFontSize.label', { defaultValue: 'Text size' });
  const paddingLabel = t('appearanceSettings.chatSidePadding.label', { defaultValue: 'Side padding on phones' });

  return (
    <>
      <SettingsRow
        label={sizeLabel}
        description={t('appearanceSettings.chatFontSize.description', { defaultValue: 'Size of the text of chat messages.' })}
      >
        <select
          value={fontSize}
          onChange={(event) => writeChatFontSize(event.target.value as ChatFontSize)}
          aria-label={sizeLabel}
          className={SELECT_CLASS}
        >
          {CHAT_FONT_SIZES.map((value) => (
            <option key={value} value={value}>{t(`appearanceSettings.chatFontSize.options.${value}`)}</option>
          ))}
        </select>
      </SettingsRow>
      <SettingsRow
        label={paddingLabel}
        description={t('appearanceSettings.chatSidePadding.description', {
          defaultValue: 'Space at the left and right of messages and the input on a phone screen. Less padding fits more text.',
        })}
      >
        <select
          value={sidePadding}
          onChange={(event) => writeChatSidePadding(event.target.value as ChatSidePadding)}
          aria-label={paddingLabel}
          className={SELECT_CLASS}
        >
          {CHAT_SIDE_PADDINGS.map((value) => (
            <option key={value} value={value}>{t(`appearanceSettings.chatSidePadding.options.${value}`)}</option>
          ))}
        </select>
      </SettingsRow>
    </>
  );
}
