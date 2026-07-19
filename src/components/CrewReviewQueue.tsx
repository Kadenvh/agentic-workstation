import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { CrewReviewDetail, CrewReviewSummary } from '../types';

async function readJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Crew evidence endpoint returned a non-JSON response');
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'error' in payload
      ? String((payload as { error: unknown }).error)
      : `Crew evidence request failed with status ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

function formatTimestamp(value?: string): string {
  if (!value) return 'not recorded';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function formatValidation(value: unknown): { command: string; status?: string } {
  if (typeof value === 'string') return { command: value };
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return {
      command: typeof record.command === 'string' ? record.command : JSON.stringify(value),
      status: typeof record.status === 'string' ? record.status : undefined
    };
  }
  return { command: String(value) };
}

function statusClass(status: string): string {
  if (status === 'succeeded') return 'border-emerald-700 bg-emerald-50 text-emerald-800';
  if (status === 'failed' || status === 'rejected') return 'border-red-700 bg-red-50 text-red-800';
  return 'border-amber-700 bg-amber-50 text-amber-800';
}

export default function CrewReviewQueue() {
  const [reviews, setReviews] = useState<CrewReviewSummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<CrewReviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await readJson<CrewReviewSummary[]>(await fetch('/api/harness/reviews'));
      setReviews(data);
      setSelectedId(current => data.some(item => item.id === current) ? current : data[0]?.id || '');
      setError('');
    } catch (loadError) {
      setReviews([]);
      setSelectedId('');
      setError(loadError instanceof Error ? loadError.message : 'Crew evidence failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    const selected = reviews.find(item => item.id === selectedId);
    if (!selected) return;
    const controller = new AbortController();
    setDetailLoading(true);
    fetch(`/api/harness/reviews/${encodeURIComponent(selected.workerId)}/${encodeURIComponent(selected.runId)}`, {
      signal: controller.signal
    })
      .then(response => readJson<CrewReviewDetail>(response))
      .then(payload => {
        setDetail(payload);
        setError('');
      })
      .catch(loadError => {
        if ((loadError as Error).name !== 'AbortError') {
          setDetail(null);
          setError(loadError instanceof Error ? loadError.message : 'Crew evidence detail failed to load');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [reviews, selectedId]);

  const summary = useMemo(() => ({
    review: reviews.filter(item => item.recommendation === 'operator-review').length,
    candidates: reviews.reduce((total, item) => total + item.candidateCount, 0),
    changed: reviews.reduce((total, item) => total + item.filesChanged, 0)
  }), [reviews]);

  return (
    <div className="space-y-5 pb-6">
      <section className="flex flex-col gap-4 border-b border-[#141414] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-55">Generated Crew evidence</div>
          <h1 className="mt-1 text-2xl font-semibold leading-tight">Evidence Review</h1>
          <p className="mt-1 text-sm opacity-65">Latest validated result for each worker with recorded execution evidence.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-emerald-800">
            <ShieldCheck size={13} /> Evidence only
          </span>
          <button
            onClick={() => void loadReviews()}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-[#141414] bg-[#141414] px-3 py-2 text-xs font-mono font-bold text-[#E4E3E0] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px border border-[#141414] bg-[#141414] sm:grid-cols-4">
        {[
          ['Latest runs', reviews.length],
          ['Operator review', summary.review],
          ['Truth candidates', summary.candidates],
          ['Files changed', summary.changed]
        ].map(([label, value]) => (
          <div key={String(label)} className="min-h-20 bg-white p-3">
            <div className="font-mono text-[9px] uppercase tracking-wider opacity-50">{label}</div>
            <div className="mt-2 text-2xl font-semibold leading-none">{value}</div>
          </div>
        ))}
      </section>

      {error && (
        <div className="flex items-start gap-2 border border-red-700 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <section className="grid min-h-[36rem] grid-cols-1 gap-px border border-[#141414] bg-[#141414] lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,2.15fr)]">
        <div className="min-w-0 bg-[#F0EFED]">
          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3 font-mono text-[10px] font-bold uppercase">
            <span>Latest worker results</span><span>{reviews.length}</span>
          </div>
          <div className="max-h-[72vh] overflow-y-auto">
            {reviews.map(review => (
              <button
                key={review.id}
                onClick={() => setSelectedId(review.id)}
                className={`w-full border-b border-black/20 p-3 text-left transition hover:bg-white ${selectedId === review.id ? 'bg-white' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{review.displayName}</div>
                    <div className="mt-0.5 truncate font-mono text-[9px] opacity-50">{review.runId}</div>
                  </div>
                  <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${statusClass(review.status)}`}>{review.status}</span>
                </div>
                <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed opacity-65">{review.summary}</p>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/10 pt-2 font-mono text-[9px]">
                  <span className="truncate font-semibold">{review.recommendation}</span>
                  <span className="shrink-0 opacity-45">{formatTimestamp(review.completedAt)}</span>
                </div>
              </button>
            ))}
            {!loading && reviews.length === 0 && (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center opacity-45">
                <ClipboardCheck size={28} />
                <span className="font-mono text-[10px] uppercase">No projected Crew results</span>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 bg-white">
          {detailLoading && !detail ? (
            <div className="flex min-h-[36rem] items-center justify-center font-mono text-[10px] uppercase opacity-45">Loading evidence...</div>
          ) : detail ? (
            <div className="space-y-5 p-3 sm:p-5">
              <div className="flex flex-col gap-3 border-b border-[#141414] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="font-mono text-[9px] uppercase opacity-45">{detail.role || 'worker'} / {detail.mode}</div>
                  <h2 className="mt-1 text-xl font-semibold not-italic">{detail.displayName}</h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed opacity-70">{detail.summary}</p>
                </div>
                <span className={`self-start border px-2 py-1 font-mono text-[9px] font-bold uppercase ${statusClass(detail.status)}`}>{detail.recommendation}</span>
              </div>

              <div className="grid grid-cols-2 gap-px border border-[#141414] bg-[#141414] lg:grid-cols-4">
                {[
                  ['Runtime', detail.runtime],
                  ['Completed', formatTimestamp(detail.completedAt)],
                  ['Mission', detail.missionId || 'not linked'],
                  ['Validations', detail.validationCount]
                ].map(([label, value]) => (
                  <div key={String(label)} className="min-w-0 bg-[#F0EFED] p-3">
                    <div className="font-mono text-[8px] uppercase opacity-45">{label}</div>
                    <div className="mt-1 break-words font-mono text-[10px] font-semibold">{value}</div>
                  </div>
                ))}
              </div>

              <div className="border-y border-[#141414] py-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-mono text-[9px] font-bold uppercase">Mutation proof</div>
                    <div className="mt-1 text-xs opacity-60">{detail.mutations.filesChanged.length} files, git {detail.mutations.gitWrites ? 'written' : 'untouched'}, GitHub {detail.mutations.githubWrites ? 'written' : 'untouched'}</div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 self-start border border-emerald-700 bg-emerald-50 px-2 py-1 font-mono text-[9px] font-bold uppercase text-emerald-800 sm:self-auto">
                    <CheckCircle2 size={12} /> No executable diff
                  </span>
                </div>
              </div>

              {detail.candidateTruthSurfaces.length > 0 && (
                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Candidate truth surfaces</div>
                  <div className="divide-y divide-black/15 border-y border-[#141414]">
                    {detail.candidateTruthSurfaces.map(candidate => (
                      <div key={candidate} className="flex items-center gap-2 py-2.5 text-xs"><FileText size={13} className="shrink-0 opacity-50" /><code className="break-all">{candidate}</code></div>
                    ))}
                  </div>
                </div>
              )}

              {detail.validation.length > 0 && (
                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Validation expectations</div>
                  <div className="divide-y divide-black/15 border-y border-[#141414]">
                    {detail.validation.map((item, index) => {
                      const validation = formatValidation(item);
                      return (
                        <div key={`${validation.command}-${index}`} className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                          <code className="break-all">{validation.command}</code>
                          {validation.status && <span className="shrink-0 font-mono text-[9px] font-bold uppercase opacity-55">{validation.status}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Evidence files</div>
                  <div className="divide-y divide-black/15 border-y border-[#141414]">
                    {detail.evidence.map(item => (
                      <div key={`${item.kind}-${item.path}`} className="py-2.5">
                        <div className="font-mono text-[8px] font-bold uppercase opacity-45">{item.kind}</div>
                        <code className="mt-1 block break-all text-[10px]">{item.path}</code>
                      </div>
                    ))}
                    {detail.request && (
                      <div className="py-2.5">
                        <div className="font-mono text-[8px] font-bold uppercase opacity-45">request / {detail.request.requestedBy || 'unknown'}</div>
                        <code className="mt-1 block break-all text-[10px]">{detail.request.path}</code>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Run route</div>
                  <div className="border-y border-[#141414] py-2.5 font-mono text-[10px] leading-relaxed">
                    <div>run: {detail.runId}</div>
                    <div>worker: {detail.workerId}</div>
                    <div>result: {detail.resultPath}</div>
                    <div>report: {detail.reportPath || 'not emitted'}</div>
                  </div>
                </div>
              </div>

              {detail.reportContent && (
                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Worker report</div>
                  <pre className="max-h-[34rem] overflow-auto whitespace-pre-wrap break-words text-[10px] leading-relaxed">{detail.reportContent}</pre>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[36rem] flex-col items-center justify-center gap-3 p-8 text-center opacity-45">
              <ClipboardCheck size={34} />
              <span className="font-mono text-[10px] uppercase">Select Crew evidence</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
