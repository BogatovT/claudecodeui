// initializeIdleCompaction / closeIdleCompaction: used by the server entrypoint
// to start and stop compacting idle Claude chats before their prompt cache expires.
// idleCompaction: used by the usage-limit-pause module to compact before a long pause.
export { closeIdleCompaction, idleCompaction, initializeIdleCompaction } from './services/idle-compaction.service.js';
