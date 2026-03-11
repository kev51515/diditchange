import { useState, useEffect, FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { monitorsApi } from '../api/monitors';
import type { MonitorPayload } from '../api/monitors';
import type { CheckInterval, WatchMode, Keyword } from '../types';
import { INTERVAL_LABELS } from '../types';

const WATCH_MODES: { value: WatchMode; label: string; desc: string }[] = [
  { value: 'full_page', label: 'Full page', desc: 'Alert on any text change on the page' },
  { value: 'css_selector', label: 'CSS selectors', desc: 'Only watch specific elements (e.g. .price)' },
  { value: 'keyword', label: 'Keywords', desc: 'Alert when a keyword appears or disappears' },
  { value: 'mixed', label: 'Mixed', desc: 'Combine selectors and keywords' },
];

export default function MonitorForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [checkInterval, setCheckInterval] = useState<CheckInterval>('h1');
  const [watchMode, setWatchMode] = useState<WatchMode>('full_page');
  const [selectorInput, setSelectorInput] = useState('');
  const [cssSelectors, setCssSelectors] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [kwWord, setKwWord] = useState('');
  const [kwCondition, setKwCondition] = useState<'appears' | 'disappears'>('appears');
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [error, setError] = useState('');

  const { data: existing } = useQuery({
    queryKey: ['monitor', id],
    queryFn: () => monitorsApi.get(id!).then((r) => r.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setUrl(existing.url);
      setCheckInterval(existing.checkInterval);
      setWatchMode(existing.watchMode);
      setCssSelectors(existing.cssSelectors);
      setKeywords(existing.keywords);
      setNotifyEmail(existing.notifyEmail);
    }
  }, [existing]);

  const createMut = useMutation({
    mutationFn: (data: MonitorPayload) => monitorsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['monitors'] }); navigate('/dashboard'); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(typeof msg === 'string' ? msg : 'Failed to create monitor');
    },
  });

  const updateMut = useMutation({
    mutationFn: (data: Partial<MonitorPayload>) => monitorsApi.update(id!, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['monitors'] }); navigate(`/monitors/${id}`); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(typeof msg === 'string' ? msg : 'Failed to update monitor');
    },
  });

  const addSelector = () => {
    const s = selectorInput.trim();
    if (s && !cssSelectors.includes(s)) {
      setCssSelectors([...cssSelectors, s]);
      setSelectorInput('');
    }
  };

  const addKeyword = () => {
    if (kwWord.trim() && !keywords.find((k) => k.word === kwWord.trim())) {
      setKeywords([...keywords, { word: kwWord.trim(), condition: kwCondition }]);
      setKwWord('');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const payload: MonitorPayload = {
      name, url, checkInterval, watchMode,
      cssSelectors: watchMode === 'css_selector' || watchMode === 'mixed' ? cssSelectors : [],
      keywords: watchMode === 'keyword' || watchMode === 'mixed' ? keywords : [],
      notifyEmail,
    };
    if (isEdit) updateMut.mutate(payload);
    else createMut.mutate(payload);
  };

  const isPending = createMut.isPending || updateMut.isPending;
  const needsSelectors = watchMode === 'css_selector' || watchMode === 'mixed';
  const needsKeywords = watchMode === 'keyword' || watchMode === 'mixed';

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-6">
        <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
          ← Back
        </button>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">
          {isEdit ? 'Edit Monitor' : 'New Monitor'}
        </h1>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic info */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">Basic info</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Apple iPhone Price" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL</label>
            <input value={url} onChange={(e) => setUrl(e.target.value)} required type="url"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="https://example.com/page" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Check frequency</label>
            <select value={checkInterval} onChange={(e) => setCheckInterval(e.target.value as CheckInterval)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {(Object.entries(INTERVAL_LABELS) as [CheckInterval, string][]).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Watch mode */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">What to watch</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {WATCH_MODES.map((mode) => (
              <label key={mode.value}
                className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                  watchMode === mode.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                }`}>
                <input type="radio" name="watchMode" value={mode.value}
                  checked={watchMode === mode.value} onChange={() => setWatchMode(mode.value)}
                  className="mt-0.5 accent-blue-600" />
                <div>
                  <p className="text-sm font-medium text-gray-800">{mode.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{mode.desc}</p>
                </div>
              </label>
            ))}
          </div>

          {/* CSS selectors */}
          {needsSelectors && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">CSS selectors</label>
              <div className="flex gap-2">
                <input value={selectorInput} onChange={(e) => setSelectorInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSelector(); }}}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder=".price, #stock-status, h1" />
                <button type="button" onClick={addSelector}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium">
                  Add
                </button>
              </div>
              {cssSelectors.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {cssSelectors.map((s) => (
                    <span key={s} className="flex items-center gap-1 bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-mono">
                      {s}
                      <button type="button" onClick={() => setCssSelectors(cssSelectors.filter((x) => x !== s))}
                        className="text-gray-400 hover:text-red-500">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Keywords */}
          {needsKeywords && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Keywords</label>
              <div className="flex gap-2">
                <input value={kwWord} onChange={(e) => setKwWord(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKeyword(); }}}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. sold out" />
                <select value={kwCondition} onChange={(e) => setKwCondition(e.target.value as 'appears' | 'disappears')}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="appears">Appears</option>
                  <option value="disappears">Disappears</option>
                </select>
                <button type="button" onClick={addKeyword}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium">
                  Add
                </button>
              </div>
              {keywords.length > 0 && (
                <div className="mt-2 space-y-1">
                  {keywords.map((kw) => (
                    <div key={kw.word} className="flex items-center gap-2 text-xs bg-gray-50 px-2 py-1.5 rounded-lg">
                      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                        kw.condition === 'appears' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>{kw.condition}</span>
                      <span className="font-mono text-gray-700">"{kw.word}"</span>
                      <button type="button" onClick={() => setKeywords(keywords.filter((k) => k.word !== kw.word))}
                        className="ml-auto text-gray-400 hover:text-red-500">×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-800 mb-3">Notifications</h2>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded" />
            <div>
              <p className="text-sm font-medium text-gray-800">Email notifications</p>
              <p className="text-xs text-gray-500">Receive an email when this monitor detects a change</p>
            </div>
          </label>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={isPending}
            className="flex-1 bg-blue-600 text-white py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50">
            {isPending ? (isEdit ? 'Saving…' : 'Creating…') : (isEdit ? 'Save changes' : 'Create monitor')}
          </button>
          <button type="button" onClick={() => navigate(-1)}
            className="px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
