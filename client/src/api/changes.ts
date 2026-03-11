import api from '../lib/axios';
import type { Change, ChangesResponse } from '../types';

export const changesApi = {
  list: (params?: { monitorId?: string; page?: number; limit?: number }) =>
    api.get<ChangesResponse>('/changes', { params }),
  get: (id: string) => api.get<Change>(`/changes/${id}`),
  unreadCount: () => api.get<{ count: number }>('/changes/unread-count'),
  markRead: (id: string) => api.patch(`/changes/${id}/read`),
  markAllRead: (monitorId?: string) =>
    api.post('/changes/read-all', monitorId ? { monitorId } : {}),
};
