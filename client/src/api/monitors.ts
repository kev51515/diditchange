import api from '../lib/axios';
import type { Monitor, Snapshot } from '../types';
import type { CheckInterval, WatchMode, Keyword } from '../types';

export interface MonitorPayload {
  name: string;
  url: string;
  checkInterval: CheckInterval;
  watchMode: WatchMode;
  cssSelectors?: string[];
  keywords?: Keyword[];
  notifyEmail?: boolean;
}

export const monitorsApi = {
  list: () => api.get<Monitor[]>('/monitors'),
  get: (id: string) => api.get<Monitor>(`/monitors/${id}`),
  create: (data: MonitorPayload) => api.post<Monitor>('/monitors', data),
  update: (id: string, data: Partial<MonitorPayload>) =>
    api.patch<Monitor>(`/monitors/${id}`, data),
  delete: (id: string) => api.delete(`/monitors/${id}`),
  pause: (id: string) => api.post<Monitor>(`/monitors/${id}/pause`),
  resume: (id: string) => api.post<Monitor>(`/monitors/${id}/resume`),
  checkNow: (id: string) => api.post(`/monitors/${id}/check`),
  snapshots: (id: string) => api.get<Snapshot[]>(`/monitors/${id}/snapshots`),
  getSnapshot: (monitorId: string, snapshotId: string) =>
    api.get<Snapshot>(`/monitors/${monitorId}/snapshots/${snapshotId}`),
};
