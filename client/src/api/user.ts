import api from '../lib/axios';
import type { User, CheckInterval } from '../types';

export const userApi = {
  me: () => api.get<User>('/user/me'),
  update: (data: Partial<{ name: string; email: string; notifyEmail: boolean; defaultInterval: CheckInterval }>) =>
    api.patch<User>('/user/me', data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.patch('/user/me/password', { currentPassword, newPassword }),
};
