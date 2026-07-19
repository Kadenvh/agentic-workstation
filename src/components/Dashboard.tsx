import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  GitPullRequest,
  RefreshCw,
  Search,
  ShieldCheck,
  Users
} from 'lucide-react';
import { CrewMember, HarnessStatus, Mission, MissionBoard, MissionStage } from '../types';

interface DashboardProps {
  onNavigate: (tab: string) => void;
}

const FALLBACK_STAGES: Array<{ id: MissionStage; label: string }> = [
  { id: 'todo', label: 'To-do' },
  { id: 'active', label: 'Active' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' }
];

const STAGE_ACCENT: Record<MissionStage, string> = {
  todo: 'border-t-zinc-500',
  active: 'border-t-sky-600',
  review: 'border-t-amber-500',
  done: 'border-t-emerald-600'
};

function formatTimestamp(value?: string): string {
  if (!value) return 'not available';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function missionMatches(mission: Mission, query: string): boolean {
  if (!query) return true;
  const haystack = [
    mission.id,
    mission.title,
    mission.summary,
    mission.owner,
    mission.phase,
    mission.mission_class,
    ...(mission.paths || [])
  ].join(' ').toLowerCase();
  return haystack.includes(query);
}

function resultFor(member: CrewMember) {
  return member.last_result || member.runtime?.last_result;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const [status, setStatus] = useState<HarnessStatus | null>(null);
  const [board, setBoard] = useState<MissionBoard | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHarness = useCallback(async () => {
    setLoading(true);
    try {
      const [statusResponse, boardResponse] = await Promise.all([
        fetch('/api/harness'),
        fetch('/api/harness/missions')
      ]);
      const statusPayload = await statusResponse.json();
      if (!statusResponse.ok) {
        throw new Error(statusPayload.error || 'DocOps adapter is unavailable');
      }
      if (!boardResponse.ok) {
        const boardError = await boardResponse.json();
        throw new Error(boardError.error || 'MISSIONS feed is unavailable');
      }
      const boardPayload = await boardResponse.json();
      setStatus(statusPayload);
      setBoard(boardPayload);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Harness load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHarness();
    const interval = window.setInterval(loadHarness, 15000);
    return () => window.clearInterval(interval);
  }, [loadHarness]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleMissions = useMemo(
    () => (board?.missions || []).filter(mission => missionMatches(mission, normalizedQuery)),
    [board, normalizedQuery]
  );
  const stages = board?.stages?.length ? board.stages : FALLBACK_STAGES;
  const crewWithResults = (board?.crew || []).filter(member => resultFor(member));

  if (!board && loading) {
    return (
      <div className="h-full flex items-center justify-center font-mono text-xs uppercase tracking-wider">
        Loading DocOps state...
      </div>
    );
  }

  if (!board || !status) {
    return (
      <div className="max-w-2xl border border-red-700 bg-red-50 p-6 space-y-4">
        <div className="flex items-center gap-2 text-red-800 font-mono text-xs font-bold uppercase">
          <AlertTriangle size={16} /> Adapter unavailable
        </div>
        <p className="text-sm text-red-900">{error || 'The canonical project adapter did not return a board.'}</p>
        <button
          onClick={loadHarness}
          className="inline-flex items-center gap-2 border border-[#141414] bg-white px-3 py-2 text-xs font-mono font-bold"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <section className="border-b border-[#141414] pb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-55">Primary operating surface</div>
          <h1 className="mt-1 text-3xl font-semibold leading-tight">DocOps</h1>
          <p className="mt-1 text-sm opacity-65">McQueenyML missions, workers, evidence, and acceptance state.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-emerald-800">
            <ShieldCheck size={13} /> Read-only adapter
          </span>
          <button
            onClick={() => onNavigate('repository')}
            className="inline-flex items-center gap-2 border border-[#141414] bg-white px-3 py-2 text-xs font-mono font-bold"
          >
            <FileCode2 size={14} /> Repository
          </button>
          <button
            onClick={loadHarness}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-[#141414] bg-[#141414] px-3 py-2 text-xs font-mono font-bold text-[#E4E3E0] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px border border-[#141414] bg-[#141414] md:grid-cols-3 xl:grid-cols-6">
        {[
          ['Missions', board.summary.mission_count],
          ['Crew', board.summary.crew_count],
          ['Manual', board.summary.manual_count],
          ['Warnings', board.summary.warning_count],
          ['Failures', board.summary.failure_count],
          ['Evidence runs', crewWithResults.length]
        ].map(([label, value]) => (
          <div key={String(label)} className="min-h-20 bg-white p-3">
            <div className="font-mono text-[9px] uppercase tracking-wider opacity-50">{label}</div>
            <div className="mt-2 text-2xl font-semibold leading-none">{value}</div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3 border-y border-[#141414] py-3 md:flex-row md:items-center md:justify-between">
        <label className="relative block w-full md:max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Filter missions, owners, paths"
            className="h-9 w-full pl-9 pr-3 text-xs font-mono"
          />
        </label>
        <div className="font-mono text-[10px] opacity-55">
          Generated {formatTimestamp(board.generated_at)} from {board.generator}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stages.map(stage => {
          const missions = visibleMissions.filter(mission => mission.stage === stage.id);
          return (
            <div key={stage.id} className={'min-w-0 border-t-4 ' + STAGE_ACCENT[stage.id]}>
              <div className="flex h-10 items-center justify-between border-x border-b border-[#141414] bg-[#CEC9C2] px-3">
                <h2 className="text-sm font-semibold not-italic">{stage.label}</h2>
                <span className="font-mono text-xs font-bold">{missions.length}</span>
              </div>
              <div className="max-h-[58vh] min-h-44 space-y-2 overflow-y-auto border-x border-b border-[#141414] bg-[#F0EFED] p-2">
                {missions.map(mission => (
                  <article key={mission.id} className="border border-[#141414] bg-white p-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-[9px] font-bold uppercase opacity-50">{mission.id}</span>
                      <span className="border border-[#141414] bg-[#F0EFED] px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase">
                        {mission.phase}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold leading-snug">{mission.title}</h3>
                    {mission.summary && <p className="mt-1.5 text-[11px] leading-relaxed opacity-65">{mission.summary}</p>}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/15 pt-2 font-mono text-[9px]">
                      <span className="truncate font-semibold">{mission.owner}</span>
                      <span className={mission.severity === 'fail' ? 'text-red-700' : mission.severity === 'warn' ? 'text-amber-700' : 'opacity-55'}>
                        {mission.severity}
                      </span>
                    </div>
                  </article>
                ))}
                {missions.length === 0 && (
                  <div className="flex min-h-32 items-center justify-center px-4 text-center font-mono text-[10px] uppercase opacity-40">
                    No matching missions
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div>
          <div className="flex items-center justify-between border-b border-[#141414] pb-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Users size={16} /> Crew registry
            </h2>
            <span className="font-mono text-[10px] opacity-50">{board.crew.length} registered</span>
          </div>
          <div className="divide-y divide-[#141414] border-b border-[#141414]">
            {board.crew.map(member => {
              const result = resultFor(member);
              return (
                <div key={member.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_9rem] sm:items-center">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{member.display_name || member.id}</div>
                    <div className="mt-0.5 truncate text-[11px] opacity-55">{member.description}</div>
                  </div>
                  <div className="font-mono text-[9px] uppercase">
                    <span className="border border-[#141414] bg-white px-1.5 py-1">{member.state}</span>
                  </div>
                  <div className="font-mono text-[9px] sm:text-right">
                    {result ? (
                      <span className={result.status === 'succeeded' ? 'text-emerald-700' : 'text-amber-700'}>
                        {result.status || 'evidence ready'}
                      </span>
                    ) : (
                      <span className="opacity-45">no result</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between border-b border-[#141414] pb-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <GitPullRequest size={16} /> Evidence review
            </h2>
            <button onClick={() => onNavigate('reviews')} className="font-mono text-[10px] font-bold uppercase underline">
              Review evidence
            </button>
          </div>
          <div className="space-y-3 py-3">
            <div className="flex items-start gap-3">
              {board.summary.failure_count === 0 ? (
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle size={17} className="mt-0.5 shrink-0 text-red-700" />
              )}
              <div>
                <div className="text-sm font-semibold">Deterministic checks</div>
                <div className="text-[11px] opacity-60">
                  {board.summary.failure_count} failures, {board.summary.warning_count} visible warnings
                </div>
              </div>
            </div>
            <div className="border-t border-black/15 pt-3 font-mono text-[10px] leading-relaxed opacity-60">
              <div>Adapter: {status.adapter}</div>
              <div>Authority: {status.authority ? 'enabled' : 'not delegated'}</div>
              <div>Board source: {status.missionBoard}</div>
              <div>Source modified: {formatTimestamp(status.missionBoardModifiedAt)}</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
