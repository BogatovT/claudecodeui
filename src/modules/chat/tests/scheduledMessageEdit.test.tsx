import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import '@/modules/i18n';
import { ScheduledMessageList } from '@/modules/chat/composer/ScheduledMessageList';
import type { ScheduledMessage } from '@/shared/types';

/** A scheduled message was cut to one line and could only be called off. */

const message: ScheduledMessage = {
  id: 'scheduled-1',
  sessionId: 'session-1',
  content: 'Check the build\nand send me the log',
  options: { attachments: [{ path: '/assets/a.png' }] },
  scheduledFor: new Date(2027, 0, 2, 9, 30).toISOString(),
  status: 'pending',
  failureReason: null,
  createdAt: '2027-01-01T00:00:00.000Z',
};

const open = (onUpdate: (id: string, input: { content: string; scheduledFor: Date }) => Promise<boolean>) => {
  render(<ScheduledMessageList scheduledMessages={[message]} onCancel={() => {}} onUpdate={onUpdate} />);
  expect(screen.getByText(/Check the build\s+and send me the log/)).toBeTruthy();
  expect(screen.getByText('1 file attached')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Edit scheduled message' }));
};

test('the text and the time can be changed', async () => {
  const onUpdate = vi.fn(async () => true);
  open(onUpdate);
  fireEvent.change(screen.getByRole('textbox', { name: 'Message text' }), { target: { value: 'Check the tests' } });
  fireEvent.change(screen.getByLabelText('Time to send'), { target: { value: '2027-01-02T18:00' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(onUpdate.mock.calls).toEqual([['scheduled-1', { content: 'Check the tests', scheduledFor: new Date(2027, 0, 2, 18, 0) }]]);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a change that came too late says so and keeps what was typed', async () => {
  open(async () => false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Message text' }), { target: { value: 'Too late' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(screen.getByRole('alert').textContent).toMatch(/may have been sent/);
  expect((screen.getByRole('textbox', { name: 'Message text' }) as HTMLTextAreaElement).value).toBe('Too late');
});

test('work paused before the usage limit has no text of the reader to edit', () => {
  render(<ScheduledMessageList scheduledMessages={[{ ...message, options: { usageLimitPause: true } }]} onCancel={() => {}} onUpdate={async () => true} />);
  expect(screen.queryByRole('button', { name: 'Edit scheduled message' })).toBeNull();
});
