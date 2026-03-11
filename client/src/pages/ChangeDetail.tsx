import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { changesApi } from '../api/changes';

function DiffLine({ line }: { line: string }) {
  if (line.startsWith('+ ')) {
    return (
      <div className="bg-green-100 text-green-900 px-2 py-px font-mono text-xs">
        {line}
      </div>
    );
  }
  if (line.startsWith('- ')) {
    return (
      <div className="bg-red-100 text-red-900 px-2 py-px font-mono text-xs">
        {line}
      </div>
    );
  }
  if (line.startsWith('APPEARED:') || line.startsWith('DISAPPEARED:')) {
    const isAppeared = line.startsWith('APPEARED:');
    return (
      <div className={`px-2 py-px font-mono text-xs font-black ${isAppeared ? 'bg-green-200 text-green-900' : 'bg-red-200 text-red-900'}`}>
        {line}
      </div>
    );
  }
  if (line === '--- Keywords ---') {
    return (
      <div className="px-2 py-1 border-t-2 border-black text-xs font-black uppercase tracking-widest text-gray-600 bg-gray-100">
        {line}
      </div>
    );
  }
  return <div className="text-gray-600 px-2 py-px font-mono text-xs">{line}</div>;
}

export default function ChangeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: change, isLoading } = useQuery({
    queryKey: ['change', id],
    queryFn: () => changesApi.get(id!).then((r) => r.data),
  });

  const markRead = useMutation({
    mutationFn: () => changesApi.markRead(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['change', id] });
      qc.invalidateQueries({ queryKey: ['changes'] });
      qc.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  // Auto-mark as read on view
  const { data: isRead } = useQuery({
    queryKey: ['change-read', id],
    queryFn: async () => {
      if (change && !change.isRead) {
        await changesApi.markRead(id!);
        qc.invalidateQueries({ queryKey: ['unread-count'] });
      }
      return true;
    },
    enabled: !!change,
    staleTime: Infinity,
  });
  void isRead;

  if (isLoading) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Loading...</div>
  );
  if (!change) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Change not found.</div>
  );

  const lines = change.diffText.split('\n');

  return (
    <div className="p-8 max-w-3xl">
      <button onClick={() => navigate(-1)}
        className="text-xs font-black uppercase tracking-widest underline mb-4 block">
        &larr; Back
      </button>

      {/* Header card */}
      <div className="nb-box bg-white p-5 mb-4">
        <h1 className="text-xl font-black uppercase tracking-tight leading-tight">
          {change.monitor?.name}
        </h1>
        <a href={change.monitor?.url} target="_blank" rel="noreferrer"
          className="text-xs font-bold text-gray-500 hover:underline break-all mt-1 block">
          {change.monitor?.url}
        </a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
            {new Date(change.detectedAt).toLocaleString()}
          </span>
          <span className="border-2 border-black bg-yellow-300 text-xs font-black uppercase tracking-widest px-2 py-0.5">
            {change.changeSummary}
          </span>
          {!change.isRead && (
            <button onClick={() => markRead.mutate()}
              className="nb-btn text-xs font-black uppercase tracking-widest">
              Mark as read
            </button>
          )}
        </div>
      </div>

      {/* Diff viewer */}
      <div className="nb-box bg-white overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b-2 border-black bg-black">
          <span className="text-xs font-black uppercase tracking-widest text-white">diff</span>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="text-green-400">+ added</span>
            <span className="text-red-400">- removed</span>
          </div>
        </div>
        <pre className="text-xs leading-relaxed overflow-x-auto max-h-[600px] overflow-y-auto bg-white">
          {lines.map((line, i) => <DiffLine key={i} line={line} />)}
        </pre>
      </div>
    </div>
  );
}
