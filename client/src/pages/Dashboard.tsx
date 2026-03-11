import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { monitorsApi } from '../api/monitors';
import type { Monitor } from '../types';
import { INTERVAL_LABELS } from '../types';

function statusDot(status: Monitor['lastStatus']) {
  const map = {
    ok: 'bg-green-500',
    changed: 'bg-blue-500',
    error: 'bg-red-500',
    pending: 'bg-gray-300',
  };
  return map[status];
}

function statusLabel(status: Monitor['lastStatus']) {
  return { ok: 'OK', changed: 'Changed', error: 'Error', pending: 'Pending' }[status];
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function MonitorCard({ monitor }: { monitor: Monitor }) {
  const qc = useQueryClient();

  const pauseMut = useMutation({
    mutationFn: () => monitorsApi.pause(monitor.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['monitors'] }),
  });
  const resumeMut = useMutation({
    mutationFn: () => monitorsApi.resume(monitor.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['monitors'] }),
  });
  const checkMut = useMutation({
    mutationFn: () => monitorsApi.checkNow(monitor.id),
    onSuccess: () => setTimeout(() => qc.invalidateQueries({ queryKey: ['monitors'] }), 3000),
  });
  const deleteMut = useMutation({
    mutationFn: () => monitorsApi.delete(monitor.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['monitors'] }),
  });

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`flex-shrink-0 w-2.5 h-2.5 rounded-full ${statusDot(monitor.lastStatus)}`} />
          <Link to={`/monitors/${monitor.id}`} className="font-semibold text-gray-900 hover:text-blue-600 truncate">
            {monitor.name}
          </Link>
          {(monitor.unreadChanges ?? 0) > 0 && (
            <span className="flex-shrink-0 bg-blue-600 text-white text-xs rounded-full px-1.5 py-0.5 font-bold">
              {monitor.unreadChanges}
            </span>
          )}
        </div>
        <span className={`flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
          monitor.lastStatus === 'ok' ? 'bg-green-50 text-green-700' :
          monitor.lastStatus === 'changed' ? 'bg-blue-50 text-blue-700' :
          monitor.lastStatus === 'error' ? 'bg-red-50 text-red-700' :
          'bg-gray-50 text-gray-600'
        }`}>
          {statusLabel(monitor.lastStatus)}
        </span>
      </div>

      <a
        href={monitor.url}
        target="_blank"
        rel="noreferrer"
        className="mt-1 text-xs text-gray-400 hover:text-blue-500 truncate block"
      >
        {monitor.url}
      </a>

      <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
        <span>⏱ {INTERVAL_LABELS[monitor.checkInterval]}</span>
        <span>Checked {timeAgo(monitor.lastCheckedAt)}</span>
        {!monitor.isActive && (
          <span className="text-amber-600 font-medium">Paused</span>
        )}
      </div>

      {monitor.errorMessage && (
        <p className="mt-2 text-xs text-red-600 bg-red-50 px-2 py-1 rounded truncate">
          {monitor.errorMessage}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <Link
          to={`/monitors/${monitor.id}`}
          className="text-xs text-gray-600 hover:text-blue-600 px-2 py-1 rounded hover:bg-gray-50"
        >
          View
        </Link>
        <Link
          to={`/monitors/${monitor.id}/edit`}
          className="text-xs text-gray-600 hover:text-blue-600 px-2 py-1 rounded hover:bg-gray-50"
        >
          Edit
        </Link>
        <button
          onClick={() => checkMut.mutate()}
          disabled={checkMut.isPending}
          className="text-xs text-gray-600 hover:text-blue-600 px-2 py-1 rounded hover:bg-gray-50 disabled:opacity-50"
        >
          {checkMut.isPending ? 'Checking…' : 'Check now'}
        </button>
        {monitor.isActive ? (
          <button
            onClick={() => pauseMut.mutate()}
            disabled={pauseMut.isPending}
            className="text-xs text-gray-600 hover:text-amber-600 px-2 py-1 rounded hover:bg-amber-50 disabled:opacity-50"
          >
            Pause
          </button>
        ) : (
          <button
            onClick={() => resumeMut.mutate()}
            disabled={resumeMut.isPending}
            className="text-xs text-gray-600 hover:text-green-600 px-2 py-1 rounded hover:bg-green-50 disabled:opacity-50"
          >
            Resume
          </button>
        )}
        <button
          onClick={() => {
            if (confirm(`Delete "${monitor.name}"? This cannot be undone.`)) {
              deleteMut.mutate();
            }
          }}
          className="ml-auto text-xs text-gray-400 hover:text-red-500 px-2 py-1 rounded hover:bg-red-50"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: monitors, isLoading } = useQuery({
    queryKey: ['monitors'],
    queryFn: () => monitorsApi.list().then((r) => r.data),
    refetchInterval: 60_000,
  });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Monitors</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {monitors?.length ?? 0} monitor{monitors?.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link
          to="/monitors/new"
          className="bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Add Monitor
        </Link>
      </div>

      {isLoading && (
        <div className="text-center py-16 text-gray-400">Loading monitors…</div>
      )}

      {!isLoading && monitors?.length === 0 && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">👁️</div>
          <h3 className="text-lg font-semibold text-gray-700">No monitors yet</h3>
          <p className="text-gray-500 text-sm mt-1">Add a website to start watching for changes.</p>
          <Link
            to="/monitors/new"
            className="mt-4 inline-block bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Add your first monitor
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {monitors?.map((m) => <MonitorCard key={m.id} monitor={m} />)}
      </div>
    </div>
  );
}
