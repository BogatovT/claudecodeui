import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import SettingsRow from '@/modules/settings/SettingsRow';
import {
  CHAT_FONT_SIZE_RANGE,
  CHAT_SIDE_PADDING_RANGE,
  readChatFontSize,
  readChatSidePadding,
  writeChatFontSize,
  writeChatSidePadding,
} from '@/shared/chatLayout';
import { subscribeToUserPreferences } from '@/shared/userSettings';

type PixelSliderProps = {
  label: string;
  value: number | null;
  range: { min: number; max: number; stock: number };
  onChange: (value: number | null) => void;
  resetLabel: string;
  stockLabel: string;
};

/** A slider in whole pixels with the value beside it; Reset returns to the stock layout. */
function PixelSlider({ label, value, range, onChange, resetLabel, stockLabel }: PixelSliderProps) {
  const shown = value ?? range.stock;
  return (
    <div className="flex w-full items-center gap-3 sm:w-72">
      <input
        type="range"
        min={range.min}
        max={range.max}
        step={1}
        value={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        aria-valuetext={`${shown} px`}
        className="h-2 min-w-0 flex-1 cursor-pointer touch-manipulation accent-primary"
      />
      <span className="w-12 shrink-0 text-right text-sm tabular-nums text-foreground">{shown} px</span>
      <button
        type="button"
        onClick={() => onChange(null)}
        disabled={value === null}
        title={value === null ? stockLabel : resetLabel}
        className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
      >
        {resetLabel}
      </button>
    </div>
  );
}

/**
 * Rendered by AppearanceSettingsTab next to the message font: the size of
 * chat text and the side padding of the transcript on phones, in pixels. The
 * stock layout stays as it is until a value is chosen (shared/chatLayout).
 */
export default function ChatLayoutSettingsRows() {
  const { t } = useTranslation('settings');
  const fontSize = useSyncExternalStore(subscribeToUserPreferences, readChatFontSize);
  const sidePadding = useSyncExternalStore(subscribeToUserPreferences, readChatSidePadding);
  const sizeLabel = t('appearanceSettings.chatFontSize.label', { defaultValue: 'Text size' });
  const paddingLabel = t('appearanceSettings.chatSidePadding.label', { defaultValue: 'Side padding on phones' });
  const resetLabel = t('appearanceSettings.chatLayoutReset', { defaultValue: 'Reset' });
  const stockLabel = t('appearanceSettings.chatLayoutStock', { defaultValue: 'Standard value' });

  return (
    <>
      <SettingsRow
        stacked
        label={sizeLabel}
        description={t('appearanceSettings.chatFontSize.description', {
          defaultValue: 'Size of the text of chat messages. Standard: {{value}} px.',
          value: CHAT_FONT_SIZE_RANGE.stock,
        })}
      >
        <PixelSlider
          label={sizeLabel}
          value={fontSize}
          range={CHAT_FONT_SIZE_RANGE}
          onChange={writeChatFontSize}
          resetLabel={resetLabel}
          stockLabel={stockLabel}
        />
      </SettingsRow>
      <SettingsRow
        stacked
        label={paddingLabel}
        description={t('appearanceSettings.chatSidePadding.description', {
          defaultValue: 'Space between the screen edge and the messages and the input on a phone. Less padding fits more text. Standard: {{value}} px.',
          value: CHAT_SIDE_PADDING_RANGE.stock,
        })}
      >
        <PixelSlider
          label={paddingLabel}
          value={sidePadding}
          range={CHAT_SIDE_PADDING_RANGE}
          onChange={writeChatSidePadding}
          resetLabel={resetLabel}
          stockLabel={stockLabel}
        />
      </SettingsRow>
    </>
  );
}
