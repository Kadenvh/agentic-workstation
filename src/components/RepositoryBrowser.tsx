import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  FileCode2,
  Folder,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { HarnessFile } from '../types';

interface FilePayload {
  path: string;
  content: string;
  size: number;
  lastModified: string;
}

async function readJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Expected JSON from ${response.url}`);
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'error' in payload
      ? String((payload as { error: unknown }).error)
      : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parentPath(value: string): string {
  const parts = value.split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}

export default function RepositoryBrowser() {
  const [currentPath, setCurrentPath] = useState('');
  const [entries, setEntries] = useState<HarnessFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<FilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDirectory = useCallback(async (directory: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/harness/files?path=${encodeURIComponent(directory)}`);
      setEntries(await readJson<HarnessFile[]>(response));
    } catch (loadError) {
      setEntries([]);
      setError(loadError instanceof Error ? loadError.message : 'Repository listing failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSelectedFile(null);
    loadDirectory(currentPath);
  }, [currentPath, loadDirectory]);

  const openFile = async (file: HarnessFile) => {
    setFileLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/harness/file?path=${encodeURIComponent(file.path)}`);
      setSelectedFile(await readJson<FilePayload>(response));
    } catch (loadError) {
      setSelectedFile(null);
      setError(loadError instanceof Error ? loadError.message : 'File read failed');
    } finally {
      setFileLoading(false);
    }
  };

  const breadcrumbs = useMemo(() => {
    const parts = currentPath.split('/').filter(Boolean);
    return parts.map((label, index) => ({ label, path: parts.slice(0, index + 1).join('/') }));
  }, [currentPath]);

  return (
    <div className="space-y-5 pb-6">
      <section className="flex flex-col gap-4 border-b border-[#141414] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-55">Canonical project adapter</div>
          <h1 className="mt-1 text-2xl font-semibold leading-tight">Repository</h1>
          <p className="mt-1 text-sm opacity-65">Inspect source and documentation without creating a second working copy.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-emerald-800">
            <ShieldCheck size={13} /> Read only
          </span>
          <button
            onClick={() => loadDirectory(currentPath)}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-[#141414] bg-[#141414] px-3 py-2 text-xs font-mono font-bold text-[#E4E3E0] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </section>

      <nav className="flex min-h-9 flex-wrap items-center gap-1 border-y border-[#141414] bg-white px-2 py-1 font-mono text-[10px]" aria-label="Repository path">
        <button onClick={() => setCurrentPath('')} className="px-1.5 py-1 font-bold hover:bg-black/5">McQueenyML</button>
        {breadcrumbs.map(crumb => (
          <span key={crumb.path} className="flex min-w-0 items-center">
            <ChevronRight size={12} className="shrink-0 opacity-40" />
            <button onClick={() => setCurrentPath(crumb.path)} className="max-w-48 truncate px-1.5 py-1 hover:bg-black/5">{crumb.label}</button>
          </span>
        ))}
      </nav>

      {error && (
        <div className="flex items-start gap-2 border border-red-700 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <section className="grid min-h-[32rem] grid-cols-1 border border-[#141414] bg-[#141414] gap-px lg:grid-cols-[minmax(15rem,0.85fr)_minmax(0,2.15fr)]">
        <div className="min-w-0 bg-[#F0EFED]">
          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3">
            <div className="font-mono text-[10px] font-bold uppercase">Files</div>
            {currentPath && (
              <button onClick={() => setCurrentPath(parentPath(currentPath))} className="p-1" title="Parent directory" aria-label="Parent directory">
                <ArrowLeft size={15} />
              </button>
            )}
          </div>
          <div className="max-h-[62vh] overflow-y-auto">
            {entries.map(entry => {
              const Icon = entry.isDirectory ? Folder : FileCode2;
              const selected = selectedFile?.path === entry.path;
              return (
                <button
                  key={entry.path}
                  onClick={() => entry.isDirectory ? setCurrentPath(entry.path) : openFile(entry)}
                  className={`grid w-full grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-black/15 px-3 py-2.5 text-left text-xs hover:bg-white ${selected ? 'bg-white font-semibold' : ''}`}
                >
                  <Icon size={14} className={entry.isDirectory ? 'text-sky-700' : 'opacity-55'} />
                  <span className="truncate">{entry.name}</span>
                  <span className="font-mono text-[9px] opacity-45">{entry.isDirectory ? '' : formatBytes(entry.size)}</span>
                </button>
              );
            })}
            {!loading && entries.length === 0 && (
              <div className="p-8 text-center font-mono text-[10px] uppercase opacity-45">No exposed entries</div>
            )}
            {loading && <div className="p-8 text-center font-mono text-[10px] uppercase opacity-45">Loading directory...</div>}
          </div>
        </div>

        <div className="min-w-0 bg-white">
          <div className="flex min-h-10 items-center justify-between gap-3 border-b border-[#141414] bg-[#CEC9C2] px-3 py-2">
            <div className="min-w-0 truncate font-mono text-[10px] font-bold">{selectedFile?.path || 'SELECT A TEXT FILE'}</div>
            {selectedFile && <span className="shrink-0 font-mono text-[9px] opacity-50">{formatBytes(selectedFile.size)}</span>}
          </div>
          {fileLoading ? (
            <div className="flex min-h-[28rem] items-center justify-center font-mono text-[10px] uppercase opacity-45">Loading file...</div>
          ) : selectedFile ? (
            <pre className="max-h-[62vh] min-h-[28rem] overflow-auto whitespace-pre p-4 font-mono text-[11px] leading-relaxed text-[#202020]">{selectedFile.content}</pre>
          ) : (
            <div className="flex min-h-[28rem] flex-col items-center justify-center gap-2 p-8 text-center opacity-45">
              <FileCode2 size={28} />
              <span className="font-mono text-[10px] uppercase">Choose a source or documentation file</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
