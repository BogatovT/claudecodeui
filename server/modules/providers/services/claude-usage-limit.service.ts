/** The account's five-hour window, as the newest report described it. */
export type ClaudeUsageReport = {
  /** Share of the five-hour window used, 0 to 1; null when not reported. */
  fiveHourUsed: number | null;
  /** When the five-hour window resets (epoch ms); null when not reported. */
  fiveHourResetsAt: number | null;
  /** Share of the weekly window used, 0 to 1; null when not reported. */
  weeklyUsed: number | null;
  /** Requests past the window go on usage credits instead of being refused. */
  creditsCoverOverage: boolean;
};

/**
 * Whether the Claude account is past its plan's included usage, as the newest
 * `rate_limit_event` of any Claude run reported it. Past that point Claude Code
 * drops the main conversation to the five-minute prompt cache
 * (https://code.claude.com/docs/en/prompt-caching), which changes what is
 * worth doing before the cache expires. Kept in memory: until a run reports,
 * nothing is known.
 */
let pastPlanLimit = false;

const reportListeners = new Set<(report: ClaudeUsageReport) => void>();

const asRecord = (value: unknown): Record<string, unknown> =>
  (value && typeof value === 'object' ? value as Record<string, unknown> : {});
const asNumber = (value: unknown): number | null =>
  (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * Reads the windows out of a `rate_limit_info`. `unifiedWindows` states both
 * windows on every event (not in the SDK's typings); the top-level fields only
 * describe the one named by `rateLimitType`, so they are the fallback.
 */
function readReport(info: Record<string, unknown>): ClaudeUsageReport {
  const windows = asRecord(info.unifiedWindows);
  const fiveHour = asRecord(windows.five_hour);
  const isFiveHour = info.rateLimitType === 'five_hour';
  const resetsAt = asNumber(fiveHour.resetsAt) ?? (isFiveHour ? asNumber(info.resetsAt) : null);
  return {
    fiveHourUsed: isFiveHour && info.status === 'rejected'
      ? 1
      : asNumber(fiveHour.utilization) ?? (isFiveHour ? asNumber(info.utilization) : null),
    fiveHourResetsAt: resetsAt === null ? null : resetsAt * 1000,
    weeklyUsed: asNumber(asRecord(windows.seven_day).utilization),
    creditsCoverOverage: info.isUsingOverage === true
      || info.overageStatus === 'allowed'
      || info.overageStatus === 'allowed_warning',
  };
}

/**
 * Used by the Claude runtime (records every `rate_limit_event` it sees), by
 * the idle-compaction module (skips compaction while past the limit, when the
 * cache is too short-lived for it to help) and by the usage-limit-pause module
 * (stops work shortly before the five-hour limit).
 */
export const claudeUsageLimitService = {
  /** Records the `rate_limit_info` of a `rate_limit_event`. */
  record(info: unknown): void {
    if (!info || typeof info !== 'object') return;
    const { status, isUsingOverage } = info as { status?: unknown; isUsingOverage?: unknown };
    pastPlanLimit = isUsingOverage === true || status === 'rejected';
    const report = readReport(info as Record<string, unknown>);
    for (const listener of reportListeners) {
      try {
        listener(report);
      } catch (error) {
        // The run that carried the event must not fail over a listener.
        console.error('[ClaudeUsageLimit] report listener failed', error);
      }
    }
  },

  /** True when the last report said the account is past its plan's usage. */
  isPastPlanLimit(): boolean {
    return pastPlanLimit;
  },

  /** Calls `listener` with every report; returns the unsubscribe function. */
  onReport(listener: (report: ClaudeUsageReport) => void): () => void {
    reportListeners.add(listener);
    return () => { reportListeners.delete(listener); };
  },
};
