import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { changesApi } from '../api/changes';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['unread-count'],
    queryFn: () => changesApi.unreadCount().then((r) => r.data),
    refetchInterval: 30_000,
  });

  const unread = data?.count ?? 0;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2.5 text-xs font-black uppercase tracking-widest border-2 border-transparent transition-none ${
      isActive
        ? 'bg-yellow-300 border-black shadow-[2px_2px_0px_#000]'
        : 'hover:bg-yellow-300 hover:border-black hover:shadow-[2px_2px_0px_#000]'
    }`;

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 bg-white border-r-4 border-black flex flex-col">
        {/* Logo */}
        <div className="px-5 py-4 border-b-4 border-black bg-black">
          <span className="text-base font-black uppercase tracking-widest text-yellow-300">
            DidItChange
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1.5">
          <NavLink to="/dashboard" className={navClass}>
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 7h18M3 12h18M3 17h18" />
            </svg>
            Monitors
          </NavLink>

          <NavLink to="/changes" className={navClass}>
            <span className="relative flex items-center gap-2.5">
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              Changes
              {unread > 0 && (
                <span className="bg-black text-yellow-300 text-xs font-black px-1.5 py-0 leading-5 border-2 border-black">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </span>
          </NavLink>

          <NavLink to="/settings" className={navClass}>
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Settings
          </NavLink>
        </nav>

        {/* User footer */}
        <div className="px-3 py-3 border-t-4 border-black bg-gray-50">
          <div className="nb-box-sm bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-tight truncate">
                  {user?.name || user?.email}
                </p>
                {user?.name && (
                  <p className="text-xs text-gray-500 font-bold truncate mt-0.5">{user.email}</p>
                )}
              </div>
              <button
                onClick={handleLogout}
                title="Log out"
                className="flex-shrink-0 p-1.5 border-2 border-black hover:bg-red-300 transition-none"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
