import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import '@/modules/i18n';
import QuickSettingsContent from '@/modules/quick-settings-panel/QuickSettingsContent';
import type { QuickSettingsPreferences } from '@/shared/types';

// The appearance row's own controls are not under test here.
vi.mock('@/shared/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  DarkModeToggle: () => null,
}));

const preferences = (idleCompaction: boolean): QuickSettingsPreferences => ({
  showRawParameters: false,
  showThinking: true,
  sendByCtrlEnter: false,
  voiceEnabled: false,
  idleCompaction,
  usageLimitPause: true,
});

describe('Compact idle chats in Quick Settings', () => {
  afterEach(cleanup);

  it('shows the switch with its explanation and saves a change', () => {
    const onPreferenceChange = vi.fn();
    render(<QuickSettingsContent isDarkMode={false} preferences={preferences(true)} onPreferenceChange={onPreferenceChange} />);

    expect(screen.getByText('Sessions')).toBeTruthy();
    expect(screen.getByText(/compacted just before its one-hour prompt cache expires/)).toBeTruthy();
    const row = screen.getByText('Compact idle chats').closest('label, div') as HTMLElement;
    const toggle = row.querySelector('input[type="checkbox"], [role="switch"]') as HTMLElement;
    expect(toggle).toBeTruthy();

    fireEvent.click(toggle);
    expect(onPreferenceChange).toHaveBeenCalledWith('idleCompaction', false);
  });

  it('has a separate switch for pausing before the 5-hour limit', () => {
    const onPreferenceChange = vi.fn();
    render(<QuickSettingsContent isDarkMode={false} preferences={preferences(false)} onPreferenceChange={onPreferenceChange} />);

    const row = screen.getByText('Pause before the 5-hour limit').closest('label, div') as HTMLElement;
    fireEvent.click(row.querySelector('input[type="checkbox"], [role="switch"]') as HTMLElement);
    expect(onPreferenceChange).toHaveBeenCalledWith('usageLimitPause', false);
    expect(onPreferenceChange).toHaveBeenCalledTimes(1);
  });
});
