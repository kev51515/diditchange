import { useState, FormEvent, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { userApi } from '../api/user';
import { useMutation } from '@tanstack/react-query';
import type { CheckInterval } from '../types';
import { INTERVAL_LABELS } from '../types';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [notifyEmail, setNotifyEmail] = useState(user?.notifyEmail ?? true);
  const [defaultInterval, setDefaultInterval] = useState<CheckInterval>(user?.defaultInterval || 'h1');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileIsError, setProfileIsError] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordIsError, setPasswordIsError] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email);
      setNotifyEmail(user.notifyEmail);
      setDefaultInterval(user.defaultInterval);
    }
  }, [user]);

  const profileMut = useMutation({
    mutationFn: () => userApi.update({ name, email, notifyEmail, defaultInterval }),
    onSuccess: (res) => {
      updateUser(res.data);
      setProfileIsError(false);
      setProfileMsg('Settings saved.');
      setTimeout(() => setProfileMsg(''), 3000);
    },
    onError: () => {
      setProfileIsError(true);
      setProfileMsg('Failed to save settings.');
    },
  });

  const passwordMut = useMutation({
    mutationFn: () => userApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setPasswordIsError(false);
      setPasswordMsg('Password changed.');
      setTimeout(() => setPasswordMsg(''), 3000);
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setPasswordIsError(true);
      setPasswordMsg(msg || 'Failed to change password.');
    },
  });

  const handleProfile = (e: FormEvent) => { e.preventDefault(); profileMut.mutate(); };
  const handlePassword = (e: FormEvent) => { e.preventDefault(); passwordMut.mutate(); };

  return (
    <div className="p-8 max-w-lg">
      <h1 className="text-3xl font-black uppercase tracking-tight mb-6 pb-4 border-b-2 border-black">
        Settings
      </h1>

      {/* Profile & preferences */}
      <div className="nb-box bg-white p-5 mb-4">
        <h2 className="text-xs font-black uppercase tracking-widest mb-4 pb-2 border-b-2 border-black">
          Profile &amp; Preferences
        </h2>

        {profileMsg && (
          <div className={`mb-4 p-3 border-2 border-black text-sm font-bold ${profileIsError ? 'bg-red-200' : 'bg-green-200'}`}>
            {profileMsg}
          </div>
        )}

        <form onSubmit={handleProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="nb-input w-full" placeholder="Your name" />
          </div>
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              className="nb-input w-full" />
          </div>
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">
              Default check interval
            </label>
            <select value={defaultInterval} onChange={(e) => setDefaultInterval(e.target.value as CheckInterval)}
              className="nb-input w-full">
              {(Object.entries(INTERVAL_LABELS) as [CheckInterval, string][]).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-black" />
            <div>
              <p className="text-sm font-black uppercase tracking-tight">Email notifications (global)</p>
              <p className="text-xs text-gray-600 mt-0.5">
                Receive email alerts for all monitors that have email enabled
              </p>
            </div>
          </label>
          <button type="submit" disabled={profileMut.isPending}
            className="nb-btn nb-btn-primary w-full justify-center text-xs font-black uppercase tracking-widest">
            {profileMut.isPending ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </div>

      {/* Change password */}
      <div className="nb-box bg-white p-5">
        <h2 className="text-xs font-black uppercase tracking-widest mb-4 pb-2 border-b-2 border-black">
          Change Password
        </h2>

        {passwordMsg && (
          <div className={`mb-4 p-3 border-2 border-black text-sm font-bold ${passwordIsError ? 'bg-red-200' : 'bg-green-200'}`}>
            {passwordMsg}
          </div>
        )}

        <form onSubmit={handlePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">
              Current password
            </label>
            <input type="password" value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)} required
              className="nb-input w-full" placeholder="••••••••" />
          </div>
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">
              New password
            </label>
            <input type="password" value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)} required minLength={8}
              className="nb-input w-full" placeholder="Min. 8 characters" />
          </div>
          <button type="submit" disabled={passwordMut.isPending}
            className="nb-btn nb-btn-primary w-full justify-center text-xs font-black uppercase tracking-widest">
            {passwordMut.isPending ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
