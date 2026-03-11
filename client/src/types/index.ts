export type CheckInterval = 'm30' | 'h1' | 'h8' | 'd1' | 'w1';
export type WatchMode = 'full_page' | 'css_selector' | 'keyword' | 'mixed';
export type MonitorStatus = 'pending' | 'ok' | 'changed' | 'error';

export interface User {
  id: string;
  email: string;
  name?: string;
  notifyEmail: boolean;
  defaultInterval: CheckInterval;
}

export interface Keyword {
  word: string;
  condition: 'appears' | 'disappears';
}

export interface Monitor {
  id: string;
  name: string;
  url: string;
  checkInterval: CheckInterval;
  watchMode: WatchMode;
  cssSelectors: string[];
  keywords: Keyword[];
  isActive: boolean;
  notifyEmail: boolean;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  lastStatus: MonitorStatus;
  errorCount: number;
  errorMessage: string | null;
  unreadChanges?: number;
  createdAt: string;
}

export interface Change {
  id: string;
  monitorId: string;
  diffText: string;
  changeSummary: string;
  isRead: boolean;
  detectedAt: string;
  monitor?: { id: string; name: string; url: string; watchMode?: WatchMode };
}

export interface Snapshot {
  id: string;
  contentHash: string;
  contentText?: string;
  fetchedAt: string;
  keywordState: Record<string, boolean>;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ChangesResponse {
  changes: Change[];
  pagination: Pagination;
}

export const INTERVAL_LABELS: Record<CheckInterval, string> = {
  m30: 'Every 30 minutes',
  h1: 'Every hour',
  h8: 'Every 8 hours',
  d1: 'Once a day',
  w1: 'Once a week',
};
