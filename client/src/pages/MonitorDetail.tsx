import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { monitorsApi } from '../api/monitors';
import { changesApi } from '../api/changes';
import { INTERVAL_LABELS } from '../types';
import type { Snapshot } from '../types';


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

const STATUS_BG: Record<string, string> = {
  ok:      'bg-green-400',
  changed: 'bg-yellow-300',
  error:   'bg-red-400',
  pending: 'bg-gray-200',
};

function SnapshotRow({ snap, index, monitorId }: { snap: Snapshot; index: number; monitorId: string }) {
  const keywords = Object.entries(snap.keywordState ?? {});
  const d = new Date(snap.fetchedAt);
  return (
    <Link
      to={`/monitors/${monitorId}/snapshots/${snap.id}`}
      className="block px-5 py-3 hover:bg-yellow-50 transition-none"
    >
      <div className="flex items-start gap-4">
        {/* Index badge */}
        <span className="flex-shrink-0 w-6 h-6 bg-black text-yellow-300 text-xs font-black flex items-center justify-center">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          {/* Timestamp — prominent */}
          <p className="text-sm font-black uppercase tracking-tight">
            {d.toLocaleString(undefined, {
              year: 'numeric', month: 'short', day: 'numeric',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
            })}
          </p>
          <p className="text-xs font-bold text-gray-500 mt-0.5">{timeAgo(snap.fetchedAt)}</p>
          {keywords.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {keywords.map(([word, present]) => (
                <span key={word}
                  className={`text-xs font-black px-2 py-0.5 border-2 border-black uppercase tracking-wide ${
                    present ? 'bg-green-200' : 'bg-red-200'
                  }`}>
                  {present ? '✓' : '✗'} {word}
                </span>
              ))}
            </div>
          )}
        </div>
        {/* Hash + arrow */}
        <div className="flex-shrink-0 flex items-center gap-2">
          <span className="font-mono text-xs text-gray-400 font-bold">
            {snap.contentHash.slice(0, 8)}
          </span>
          <span className="text-xs font-black text-gray-400">&rsaquo;</span>
        </div>
      </div>
    </Link>
  );
}

export default function MonitorDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: monitor, isLoading } = useQuery({
    queryKey: ['monitor', id],
    queryFn: () => monitorsApi.get(id!).then((r) => r.data),
    refetchInterval: 30_000,
  });

  const { data: changes } = useQuery({
    queryKey: ['changes', id],
    queryFn: () => changesApi.list({ monitorId: id, limit: 20 }).then((r) => r.data),
    refetchInterval: 30_000,
  });

  const { data: snapshots } = useQuery({
    queryKey: ['snapshots', id],
    queryFn: () => monitorsApi.snapshots(id!).then((r) => r.data),
    refetchInterval: 60_000,
  });

  const checkMut = useMutation({
    mutationFn: () => monitorsApi.checkNow(id!),
    onSuccess: () => setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['monitor', id] });
      qc.invalidateQueries({ queryKey: ['snapshots', id] });
    }, 3000),
  });

  const deleteMut = useMutation({
    mutationFn: () => monitorsApi.delete(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['monitors'] }); navigate('/dashboard'); },
  });

  const markAllRead = useMutation({
    mutationFn: () => changesApi.markAllRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['changes', id] }),
  });

  if (isLoading) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Loading...</div>
  );
  if (!monitor) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Monitor not found.</div>
  );

  const statusBg = STATUS_BG[monitor.lastStatus] ?? 'bg-gray-200';

  return (
    <div className="p-8 max-w-3xl">
      <button onClick={() => navigate('/dashboard')}
        className="text-xs font-black uppercase tracking-widest underline mb-4 block">
        &larr; All Monitors
      </button>

      {/* Header */}
      <div className="nb-box bg-white mb-4">
        <div className={`${statusBg} px-5 py-3 border-b-2 border-black flex items-center justify-between`}>
          <span className="text-xs font-black uppercase tracking-widest">
            {monitor.lastStatus}
          </span>
          {!monitor.isActive && (
            <span className="bg-black text-white text-xs font-black px-2 py-0.5 uppercase tracking-widest">
              Paused
            </span>
          )}
        </div>
        <div className="p-5">
          <h1 className="text-2xl font-black uppercase tracking-tight leading-tight">{monitor.name}</h1>
          <a href={monitor.url} target="_blank" rel="noreferrer"
            className="text-xs font-bold text-gray-500 hover:underline break-all mt-1 block">
            {monitor.url}
          </a>
          {monitor.errorMessage && (
            <div className="mt-3 p-2 border-2 border-black bg-red-200 text-xs font-bold">
              {monitor.errorMessage}
            </div>
          )}
        </div>

        {/* Action strip */}
        <div className="border-t-2 border-black flex">
          <Link to={`/monitors/${id}/edit`}
            className="flex-1 py-2.5 text-center text-xs font-black uppercase tracking-widest hover:bg-yellow-300 border-r-2 border-black transition-none">
            Edit
          </Link>
          <button onClick={() => checkMut.mutate()} disabled={checkMut.isPending}
            className="flex-1 py-2.5 text-xs font-black uppercase tracking-widest hover:bg-yellow-300 border-r-2 border-black disabled:opacity-40 transition-none">
            {checkMut.isPending ? '...' : 'Check Now'}
          </button>
          <button onClick={() => { if (confirm(`Delete "${monitor.name}"?`)) deleteMut.mutate(); }}
            className="flex-1 py-2.5 text-xs font-black uppercase tracking-widest hover:bg-red-300 transition-none">
            Delete
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          { label: 'Frequency',    value: INTERVAL_LABELS[monitor.checkInterval] },
          { label: 'Last Checked', value: timeAgo(monitor.lastCheckedAt) },
          { label: 'Watch Mode',   value: monitor.watchMode.replace(/_/g, ' ') },
          { label: 'Total Changes',value: String(changes?.pagination?.total ?? '—') },
        ].map(({ label, value }) => (
          <div key={label} className="nb-box-sm bg-white p-3">
            <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-0.5">{label}</p>
            <p className="text-sm font-black uppercase tracking-tight">{value}</p>
          </div>
        ))}
      </div>

      {/* Snapshot history */}
      <div className="nb-box bg-white mb-4">
        <div className="flex items-center justify-between px-5 py-3 border-b-2 border-black bg-black">
          <h2 className="text-xs font-black uppercase tracking-widest text-yellow-300">Check History</h2>
          <span className="text-xs font-bold text-gray-400">
            {snapshots?.length ?? 0} snapshot{snapshots?.length !== 1 ? 's' : ''}
          </span>
        </div>

        {!snapshots?.length && (
          <div className="py-8 text-center text-sm font-bold uppercase tracking-widest text-gray-400">
            No snapshots yet.
          </div>
        )}

        <div className="divide-y-2 divide-black max-h-64 overflow-y-auto">
          {snapshots?.map((snap, i) => (
            <SnapshotRow key={snap.id} snap={snap} index={i} monitorId={id!} />
          ))}
        </div>
      </div>

      {/* Change history */}
      <div className="nb-box bg-white">
        <div className="flex items-center justify-between px-5 py-3 border-b-2 border-black">
          <h2 className="text-xs font-black uppercase tracking-widest">Change History</h2>
          {changes?.changes?.some((c) => !c.isRead) && (
            <button onClick={() => markAllRead.mutate()}
              className="text-xs font-black uppercase tracking-widest underline hover:no-underline">
              Mark all read
            </button>
          )}
        </div>

        {!changes?.changes?.length && (
          <div className="py-12 text-center text-sm font-bold uppercase tracking-widest text-gray-400">
            No changes detected yet.
          </div>
        )}

        <div className="divide-y-2 divide-black">
          {changes?.changes?.map((change) => (
            <Link key={change.id} to={`/changes/${change.id}`}
              className={`block px-5 py-4 hover:bg-yellow-50 transition-none ${!change.isRead ? 'bg-yellow-50/60' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  {!change.isRead && (
                    <span className="mt-1 w-2 h-2 flex-shrink-0 bg-black inline-block" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-tight">{change.changeSummary}</p>
                    <pre className="mt-1 text-xs font-mono text-gray-500 truncate">
                      {change.diffText.slice(0, 120)}
                    </pre>
                  </div>
                </div>
                <span className="flex-shrink-0 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                  {new Date(change.detectedAt).toLocaleString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
