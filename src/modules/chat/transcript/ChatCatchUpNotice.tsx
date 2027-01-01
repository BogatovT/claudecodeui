import { useTranslation } from 'react-i18next';
import { CheckIcon, Loader2Icon } from 'lucide-react';

import type { ChatCatchUpStatus } from '@/modules/chat/hooks/useChatCatchUp';

/**
 * Rendered by ChatInterface over the bottom left corner of the transcript: the
 * chat is reconnecting, is loading what was missed, or is up to date again.
 * Takes no room and no taps.
 */
export default function ChatCatchUpNotice({ status }: { status: ChatCatchUpStatus }) {
  const { t } = useTranslation('chat');
  return (
    // Always mounted, so that a screen reader announces the text when it appears.
    <div role="status" aria-live="polite" className="pointer-events-none absolute bottom-full left-2 z-20 mb-2 sm:left-4">
      {status && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-xs text-muted-foreground shadow-sm">
          {status === 'updated'
            ? <CheckIcon className="h-3.5 w-3.5 text-green-600 dark:text-green-400" aria-hidden />
            : <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden />}
          {t(`catchUp.${status}`)}
        </span>
      )}
    </div>
  );
}
