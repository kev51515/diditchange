import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { monitorsApi } from '../api/monitors';

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function SnapshotDetail() {
  const { id, snapshotId } = useParams<{ id: string; snapshotId: string }>();
  const navigate = useNavigate();

  const { data: monitor } = useQuery({
    queryKey: ['monitor', id],
    queryFn: () => monitorsApi.get(id!).then((r) => r.data),
  });

  const { data: snapshot, isLoading } = useQuery({
    queryKey: ['snapshot', id, snapshotId],
    queryFn: () => monitorsApi.getSnapshot(id!, snapshotId!).then((r) => r.data),
  });

  const keywords = Object.entries(snapshot?.keywordState ?? {});

  if (isLoading) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Loading...</div>
  );
  if (!snapshot) return (
    <div className="p-8 text-sm font-bold uppercase tracking-widest text-gray-400">Snapshot not found.</div>
  );

  const d = new Date(snapshot.fetchedAt);

  return (
    <div className="p-8 max-w-4xl">
      {/* Back */}
      <button
        onClick={() => navigate(`/monitors/${id}`)}
        className="text-xs font-black uppercase tracking-widest underline mb-4 block"
      >
        &larr; Back to {monitor?.name ?? 'Monitor'}
      </button>

      {/* Header card */}
      <div className="nb-box bg-white mb-4">
        <div className="px-5 py-3 border-b-2 border-black bg-black flex items-center justify-between">
          <h1 className="text-xs font-black uppercase tracking-widest text-yellow-300">Snapshot</h1>
          <span className="font-mono text-xs text-gray-400">{snapshot.contentHash.slice(0, 16)}</span>
        </div>
        <div className="p-5">
          {/* Timestamp */}
          <p className="text-xl font-black uppercase tracking-tight">
            {d.toLocaleString(undefined, {
              weekday: 'short',
              year: 'numeric', month: 'short', day: 'numeric',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
            })}
          </p>
          <p className="text-xs font-bold text-gray-500 mt-1">{timeAgo(snapshot.fetchedAt)}</p>

          {/* Keyword state */}
          {keywords.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-2">Keywords</p>
              <div className="flex flex-wrap gap-2">
                {keywords.map(([word, present]) => (
                  <span key={word}
                    className={`text-xs font-black px-3 py-1 border-2 border-black uppercase tracking-wide ${
                      present ? 'bg-green-200' : 'bg-red-200'
                    }`}>
                    {present ? '✓' : '✗'} {word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Meta row */}
          <div className="mt-4 flex gap-3">
            <div className="nb-box-sm bg-gray-50 px-3 py-2">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Size</p>
              <p className="text-sm font-black">
                {snapshot.contentText
                  ? `${(snapshot.contentText.length / 1024).toFixed(1)} KB`
                  : '—'}
              </p>
            </div>
            <div className="nb-box-sm bg-gray-50 px-3 py-2">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Lines</p>
              <p className="text-sm font-black">
                {snapshot.contentText
                  ? snapshot.contentText.split('\n').length.toLocaleString()
                  : '—'}
              </p>
            </div>
            <div className="nb-box-sm bg-gray-50 px-3 py-2 flex-1 min-w-0">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Hash</p>
              <p className="text-sm font-black font-mono truncate">{snapshot.contentHash}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content viewer */}
      <div className="nb-box bg-white">
        <div className="px-5 py-3 border-b-2 border-black flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-widest">Page Content</h2>
          {snapshot.contentText && (
            <button
              onClick={() => {
                const blob = new Blob([snapshot.contentText!], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `snapshot-${snapshot.id.slice(0, 8)}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="text-xs font-black uppercase tracking-widest border-2 border-black px-3 py-1 hover:bg-yellow-300 transition-none"
            >
              Download
            </button>
          )}
        </div>

        {!snapshot.contentText ? (
          <div className="py-12 text-center text-sm font-bold uppercase tracking-widest text-gray-400">
            No content stored.
          </div>
        ) : (
          <pre className="p-5 text-xs font-mono leading-relaxed overflow-auto max-h-[60vh] whitespace-pre-wrap break-words bg-gray-50">
            {snapshot.contentText}
          </pre>
        )}
      </div>
    </div>
  );
}
