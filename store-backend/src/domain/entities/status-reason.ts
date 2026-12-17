import type { STATUS_REASON } from './status-reason-values.js';

export type StatusReason = (typeof STATUS_REASON)[keyof typeof STATUS_REASON];
