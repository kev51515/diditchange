import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { changesApi } from '../api/changes';

export default function Changes() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['changes', 'all', page],
    queryFn: () => changesApi.list({ page, limit: 25 }).then((r) => r.data),
    refetchInterval: 30_000,
  });

  const markAllRead = useMutation({
    mutationFn: () => changesApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['changes'] });
      qc.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  return (
    <div className="p-8 max-w-3xl">
      {/* Header */}
      <div className="flex items-end justify-between mb-6 pb-4 border-b-2 border-black">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight">Changes</h1>
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">
            {data?.pagination?.total ?? 0} total
          </p>
        </div>
        <button onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}
          className="nb-btn text-xs font-black uppercase tracking-widest disabled:opacity-40">
          Mark all read
        </button>
      </div>

      {isLoading && (
        <div className="py-16 text-center text-sm font-bold uppercase tracking-widest text-gray-400">
          Loading...
        </div>
      )}

      {!isLoading && data?.changes.length === 0 && (
        <div className="nb-box p-12 text-center bg-yellow-50">
          <p className="text-2xl font-black uppercase tracking-tight mb-2">All caught up</p>
          <p className="text-sm font-bold text-gray-600">No changes recorded yet.</p>
        </div>
      )}

      {(data?.changes.length ?? 0) > 0 && (
        <div className="nb-box bg-white divide-y-2 divide-black">
          {data?.changes.map((change) => (
            <Link key={change.id} to={`/changes/${change.id}`}
              className={`block px-5 py-4 hover:bg-yellow-50 transition-none ${!change.isRead ? 'bg-yellow-50/60' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  {!change.isRead && (
                    <span className="mt-1.5 w-2 h-2 flex-shrink-0 bg-black inline-block" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-tight">{change.monitor?.name}</p>
                    <p className="text-xs font-bold text-gray-500 truncate mt-0.5">{change.monitor?.url}</p>
                    <p className="text-xs font-bold text-gray-700 mt-1">{change.changeSummary}</p>
                  </div>
                </div>
                <span className="flex-shrink-0 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                  {new Date(change.detectedAt).toLocaleString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.pagination.pages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="nb-btn text-xs font-black uppercase tracking-widest disabled:opacity-40">
            &larr; Prev
          </button>
          <span className="text-xs font-black uppercase tracking-widest">
            {data.pagination.page} / {data.pagination.pages}
          </span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= data.pagination.pages}
            className="nb-btn text-xs font-black uppercase tracking-widest disabled:opacity-40">
            Next &rarr;
          </button>
        </div>
      )}
    </div>
  );
}
