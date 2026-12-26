import assert from 'node:assert/strict';

import { act, renderHook, waitFor } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { beforeEach, test, vi } from 'vitest';

import { useChatComposerState } from '@/modules/chat/hooks/useChatComposerState';
import { confirmSendAck } from '@/modules/chat/utils/sendAcks';
import { resetChatDrafts } from '@/shared/chatDrafts';
import type { PermissionMode, Project, ProjectSession } from '@/shared/types';

/**
 * Sending with no connection used to clear the composer and change nothing
 * else: the text was gone and nothing said why. A socket that is not open now
 * leaves the text where it is with an error, and a send the server never
 * confirms (a phone that lost its network keeps the socket "open") brings the
 * text back with an error.
 */

const PROJECT: Project = { projectId: 'project-1', displayName: 'Project One', fullPath: '/tmp/project-one' };
const SESSION: ProjectSession = { id: 'session-delivery' };

// The real wait is 8 s; the tests wait 50 ms.
vi.mock('@/modules/chat/utils/sendAcks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/chat/utils/sendAcks')>();
  return { ...actual, expectSendAck: (id: string, onTimeout: () => void) => actual.expectSendAck(id, onTimeout, 50) };
});

vi.mock('@/shared/api', () => {
  const okJson = (data: unknown) => Promise.resolve({ ok: true, json: async () => data });
  return {
    api: {
      user: {
        drafts: () => okJson({ success: true, drafts: [] }),
        saveDraft: () => okJson({ success: true }),
        deleteDraft: () => okJson({ success: true }),
        preferences: () => okJson({ success: true, preferences: {} }),
        savePreferences: () => okJson({ success: true, preferences: {} }),
      },
      commands: { list: () => okJson({ success: true, commands: [] }) },
      providers: {
        skills: () => okJson({ success: true, skills: [] }),
        sessionPromptSuggestion: () => okJson({ success: true, data: { suggestion: null } }),
        dismissSessionPromptSuggestion: () => okJson({ success: true }),
      },
      files: { search: () => okJson({ success: true, files: [] }) },
      getFiles: () => okJson({ success: true, data: [] }),
    },
  };
});

const render = (sendMessage: (frame: unknown) => boolean) => {
  const addMessage = vi.fn();
  const onSessionIdle = vi.fn();
  const view = renderHook(() => useChatComposerState({
    routeSessionId: null,
    selectedProject: PROJECT,
    selectedSession: SESSION,
    currentSessionId: SESSION.id,
    provider: 'claude',
    permissionMode: 'default',
    cyclePermissionMode: () => undefined,
    resolvePermissionModeForProvider: () => 'default' as PermissionMode,
    currentProviderModel: 'test-model',
    currentProviderEffort: 'medium',
    isLoading: false,
    canAbortSession: false,
    tokenBudget: null,
    sendMessage,
    onSessionIdle,
    scrollToBottom: () => undefined,
    addMessage,
    setIsUserScrolledUp: () => undefined,
    setPendingPermissionRequests: () => undefined,
  }));
  return { view, addMessage, onSessionIdle };
};

const enter = { key: 'Enter', shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, nativeEvent: { isComposing: false }, preventDefault: () => {} } as unknown as KeyboardEvent<HTMLTextAreaElement>;

const send = async (view: ReturnType<typeof render>['view'], text: string) => {
  await act(async () => { view.result.current.setInput(text); });
  await act(async () => { view.result.current.handleKeyDown(enter); });
};

beforeEach(() => { localStorage.clear(); resetChatDrafts(); });

test('with no open socket the text stays in the composer and an error says why', async () => {
  const sendMessage = vi.fn((_frame: unknown) => false);
  const { view, addMessage } = render(sendMessage);
  await send(view, 'Пункт 1. Проверь сборку');
  await waitFor(() => assert.equal(sendMessage.mock.calls.length, 1));

  assert.equal(view.result.current.input, 'Пункт 1. Проверь сборку');
  const types = addMessage.mock.calls.map(([message]) => message.type);
  assert.deepEqual(types, ['error'], 'no user bubble for a message that was not sent');
});

test('a send the server never confirms puts the text back and says so', async () => {
  const sendMessage = vi.fn((_frame: unknown) => true);
  const { view, addMessage, onSessionIdle } = render(sendMessage);
  await send(view, 'hello');
  await waitFor(() => assert.equal(sendMessage.mock.calls.length, 1));
  assert.equal(view.result.current.input, '');

  await waitFor(() => assert.equal(view.result.current.input, 'hello'));
  assert.ok(addMessage.mock.calls.some(([message]) => message.type === 'error'));
  assert.deepEqual(onSessionIdle.mock.calls[0], [SESSION.id]);
});

test('a confirmed send changes nothing more', async () => {
  const sendMessage = vi.fn((_frame: unknown) => true);
  const { view, addMessage } = render(sendMessage);
  await send(view, 'hello');
  await waitFor(() => assert.equal(sendMessage.mock.calls.length, 1));
  const frame = sendMessage.mock.calls[0][0] as unknown as { clientRequestId: string };
  confirmSendAck(frame.clientRequestId);

  await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 120); }); });
  assert.equal(view.result.current.input, '');
  assert.equal(addMessage.mock.calls.some(([message]) => message.type === 'error'), false);
});

test('Retry replaces the last message in place and sends an earlier one again, leaving the composer alone', async () => {
  const sendMessage = vi.fn((_frame: unknown) => true);
  const { view } = render(sendMessage);
  await act(async () => { view.result.current.setInput('half-typed draft'); });

  const last = { type: 'user', content: 'Проверь лимиты', timestamp: new Date(), transcriptAnchorId: 'anchor-last' } as never;
  await act(async () => { view.result.current.retryMessage(last, true); });
  await waitFor(() => assert.equal(sendMessage.mock.calls.length, 1));
  const replaced = sendMessage.mock.calls[0][0] as { type: string; anchorId?: string; content: string };
  assert.deepEqual([replaced.type, replaced.anchorId, replaced.content], ['chat.edit-send', 'anchor-last', 'Проверь лимиты']);

  const earlier = { type: 'user', content: 'Старый запрос', timestamp: new Date(), transcriptAnchorId: 'anchor-old' } as never;
  await act(async () => { view.result.current.retryMessage(earlier, false); });
  await waitFor(() => assert.equal(sendMessage.mock.calls.length, 2));
  const again = sendMessage.mock.calls[1][0] as { type: string; anchorId?: string; content: string };
  assert.deepEqual([again.type, again.anchorId, again.content], ['chat.send', undefined, 'Старый запрос']);

  assert.equal(view.result.current.input, 'half-typed draft');
});
