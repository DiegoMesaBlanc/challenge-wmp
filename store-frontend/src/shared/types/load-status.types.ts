import type { LOAD_STATUS } from '../constants/load-status/load-status';

export type LoadStatus = (typeof LOAD_STATUS)[keyof typeof LOAD_STATUS];
