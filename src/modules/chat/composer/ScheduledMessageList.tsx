import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CirclePause, Clock, PencilIcon, X } from 'lucide-react';

import type { ScheduledMessage } from '@/shared/types';
import { readLocalDateTime, toLocalInputValue } from '@/modules/chat/utils/localDateTime';

type UpdateScheduledMessage = (id: string, input: { content: string; scheduledFor: Date }) => Promise<boolean>;

type ScheduledMessageListProps = {
  scheduledMessages: ScheduledMessage[];
  onCancel: (id: string) => void;
  /** Saves another text or time; without it the messages can only be called off. */
  onUpdate?: UpdateScheduledMessage;
};

const countAttachments = (message: ScheduledMessage): number => (
  Array.isArray(message.options?.attachments) ? message.options.attachments.length : 0
);

/** The text and the time of one scheduled message, open for changes inside its card. */
function ScheduledMessageEditor({ message, onUpdate, onClose }: {
  message: ScheduledMessage;
  onUpdate: UpdateScheduledMessage;
  onClose: () => void;
}) {
  const { t } = useTranslation('chat');
  const [content, setContent] = useState(message.content);
  const [time, setTime] = useState(() => toLocalInputValue(new Date(message.scheduledFor)));
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const scheduledFor = readLocalDateTime(time);
  const canSave = !isSaving && scheduledFor !== null && Boolean(content.trim() || countAttachments(message));

  const save = async () => {
    if (!scheduledFor) return;
    setIsSaving(true);
    setHasFailed(false);
    const isSaved = await onUpdate(message.id, { content, scheduledFor });
    setIsSaving(false);
    if (isSaved) onClose();
    else setHasFailed(true);
  };

  return (
    <div className="mt-1.5 flex flex-col gap-2">
      <textarea
        dir="auto"
        autoFocus
        rows={Math.min(8, Math.max(3, content.split('\n').length))}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        aria-label={t('schedule.editText')}
        className="w-full resize-y rounded-md border border-border/60 bg-background px-2 py-1.5 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="datetime-local"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          aria-label={t('schedule.editTime')}
          className="min-w-0 flex-1 rounded-md border border-border/60 bg-background px-2 py-1 text-xs text-foreground"
        />
        <button type="button" onClick={onClose} className="rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          {t('schedule.editCancel')}
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!canSave}
          className="rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {t('schedule.editSave')}
        </button>
      </div>
      {hasFailed && <p role="alert" className="text-xs text-red-500">{t('schedule.editFailed')}</p>}
    </div>
  );
}

/**
 * Rendered by ChatComposer above the input, so a message waiting to be sent is
 * visible in the session it will be sent to, whole, and can be changed or
 * called off.
 *
 * Failed ones are shown too: a message that did not go is exactly the thing a
 * user needs to know about, and the server records why. Dismissing one goes
 * through the same cancel endpoint, so it stays gone across reloads.
 */
export function ScheduledMessageList({ scheduledMessages, onCancel, onUpdate }: ScheduledMessageListProps) {
  const { t } = useTranslation('chat');
  const [editedId, setEditedId] = useState<string | null>(null);
  const visible = scheduledMessages.filter(
    (message) => message.status === 'pending' || message.status === 'failed',
  );

  if (visible.length === 0) {
    return null;
  }

  return (
    <div className="mx-auto mb-2 flex chat-content-width flex-col gap-1.5">
      {visible.map((message) => {
        const isFailed = message.status === 'failed';
        // Work the server paused before the five-hour limit: what matters is
        // when it goes on, not the text it will be continued with.
        const isLimitPause = !isFailed && Boolean(message.options?.usageLimitPause);
        const when = new Date(message.scheduledFor).toLocaleString();
        const cancelLabel = isFailed
          ? t('schedule.dismiss')
          : t(isLimitPause ? 'schedule.limitPauseCancel' : 'schedule.cancel');
        const attachmentCount = countAttachments(message);
        const isEdited = editedId === message.id;

        return (
          <div
            key={message.id}
            className={`rounded-xl border px-3 py-2 text-xs ${
              isFailed
                ? 'border-red-500/30 bg-red-500/10'
                : 'border-border/60 bg-muted/40'
            }`}
          >
            <div className="flex items-start gap-2">
              {isFailed ? (
                <AlertTriangle className="mt-1 h-3.5 w-3.5 shrink-0 text-red-500" />
              ) : isLimitPause ? (
                <CirclePause className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <Clock className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              )}
              <p className="mt-1 min-w-0 flex-1 text-[11px] text-muted-foreground">
                {isFailed
                  ? t('schedule.failed', { reason: message.failureReason ?? '' })
                  : t(isLimitPause ? 'schedule.limitPause' : 'schedule.pending', { when })}
              </p>
              {onUpdate && !isLimitPause && !isEdited && (
                <button
                  type="button"
                  onClick={() => setEditedId(message.id)}
                  title={t('schedule.edit')}
                  aria-label={t('schedule.edit')}
                  className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <PencilIcon className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onCancel(message.id)}
                title={cancelLabel}
                aria-label={cancelLabel}
                className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {isEdited && onUpdate ? (
              <ScheduledMessageEditor message={message} onUpdate={onUpdate} onClose={() => setEditedId(null)} />
            ) : (
              <p
                tabIndex={0}
                className="mt-0.5 max-h-28 overflow-y-auto whitespace-pre-wrap break-words rounded-sm text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isLimitPause ? t('schedule.limitPauseNote', { when }) : message.content}
              </p>
            )}
            {attachmentCount > 0 && (
              <p className="mt-0.5 text-muted-foreground">{t('input.queue.attachments', { count: attachmentCount })}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
