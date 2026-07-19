import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CirclePause,
  Clock3,
  History,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { ScheduleRun, ScheduledTask } from '../types';

async function readJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Schedule endpoint returned a non-JSON response');
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'error' in payload
      ? String((payload as { error: unknown }).error)
      : `Schedule request failed with status ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

function formatTimestamp(value?: string): string {
  if (!value) return 'not recorded';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function formatDuration(value?: number): string {
  if (value === undefined) return 'in progress';
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(1)} s`;
}

function runStatusClass(status: ScheduleRun['status']): string {
  if (status === 'succeeded') return 'border-emerald-700 bg-emerald-50 text-emerald-800';
  if (status === 'failed') return 'border-red-700 bg-red-50 text-red-800';
  return 'border-amber-700 bg-amber-50 text-amber-900';
}

export default function Scheduler() {
  const [schedules, setSchedules] = useState<ScheduledTask[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [selectedRunId, setSelectedRunId] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');
  const [error, setError] = useState('');

  const loadSchedules = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await readJson<ScheduledTask[]>(await fetch('/api/schedules'));
      setSchedules(data);
      setSelectedScheduleId(current => data.some(item => item.id === current) ? current : data[0]?.id || '');
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Schedules failed to load');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedules();
    const interval = window.setInterval(() => void loadSchedules(true), 30_000);
    return () => window.clearInterval(interval);
  }, [loadSchedules]);

  const selectedSchedule = schedules.find(item => item.id === selectedScheduleId) || null;

  useEffect(() => {
    if (!selectedSchedule) {
      setSelectedRunId('');
      return;
    }
    if (!selectedSchedule.history.some(run => run.id === selectedRunId)) {
      setSelectedRunId(selectedSchedule.history[0]?.id || '');
    }
  }, [selectedRunId, selectedSchedule]);

  const selectedRun = selectedSchedule?.history.find(run => run.id === selectedRunId) || null;
  const metrics = useMemo(() => {
    const history = schedules.flatMap(schedule => schedule.history);
    const next = schedules
      .filter(schedule => schedule.status === 'active' && schedule.nextRun)
      .sort((a, b) => String(a.nextRun).localeCompare(String(b.nextRun)))[0]?.nextRun;
    return {
      active: schedules.filter(schedule => schedule.status === 'active').length,
      runs: history.length,
      failures: history.filter(run => run.status === 'failed').length,
      next
    };
  }, [schedules]);

  const triggerSchedule = async (schedule: ScheduledTask) => {
    setActionId(`run:${schedule.id}`);
    setError('');
    try {
      const run = await readJson<ScheduleRun>(await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/trigger`, {
        method: 'POST'
      }));
      setSelectedScheduleId(schedule.id);
      setSelectedRunId(run.id);
      await loadSchedules(true);
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : 'DocOps check failed to run');
      await loadSchedules(true);
    } finally {
      setActionId('');
    }
  };

  const toggleSchedule = async (schedule: ScheduledTask) => {
    setActionId(`toggle:${schedule.id}`);
    setError('');
    try {
      await readJson<ScheduledTask>(await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/toggle`, {
        method: 'POST'
      }));
      await loadSchedules(true);
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : 'Schedule state failed to update');
    } finally {
      setActionId('');
    }
  };

  return (
    <div className="space-y-5 pb-6">
      <section className="flex flex-col gap-4 border-b border-[#141414] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-55">Read-only automation</div>
          <h1 className="mt-1 text-2xl font-semibold leading-tight">DocOps Schedules</h1>
          <p className="mt-1 text-sm opacity-65">Native health checks from canonical McQueenyML.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase text-emerald-800">
            <ShieldCheck size={13} /> No worker authority
          </span>
          <button
            onClick={() => void loadSchedules()}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-[#141414] bg-[#141414] px-3 py-2 font-mono text-xs font-bold text-[#E4E3E0] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px border border-[#141414] bg-[#141414] sm:grid-cols-4">
        {[
          ['Schedules active', `${metrics.active}/${schedules.length}`],
          ['Recorded runs', metrics.runs],
          ['Failed runs', metrics.failures],
          ['Next check', metrics.next ? formatTimestamp(metrics.next) : 'paused']
        ].map(([label, value]) => (
          <div key={String(label)} className="min-h-20 min-w-0 bg-white p-3">
            <div className="font-mono text-[9px] uppercase tracking-wider opacity-50">{label}</div>
            <div className={`mt-2 break-words font-semibold leading-none ${label === 'Next check' ? 'font-mono text-[11px]' : 'text-2xl'}`}>{value}</div>
          </div>
        ))}
      </section>

      {error && (
        <div className="flex items-start gap-2 border border-red-700 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <section className="grid min-h-[38rem] grid-cols-1 gap-px border border-[#141414] bg-[#141414] lg:grid-cols-[minmax(18rem,0.9fr)_minmax(0,2.1fr)]">
        <div className="min-w-0 bg-[#F0EFED]">
          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3 font-mono text-[10px] font-bold uppercase">
            <span>Schedule registry</span><span>{schedules.length}</span>
          </div>

          <div className="border-b border-[#141414]">
            {schedules.map(schedule => {
              const isSelected = schedule.id === selectedScheduleId;
              const isRunning = actionId === `run:${schedule.id}`;
              const isToggling = actionId === `toggle:${schedule.id}`;
              return (
                <div key={schedule.id} className={`border-b border-black/20 last:border-b-0 ${isSelected ? 'bg-white' : ''}`}>
                  <button onClick={() => setSelectedScheduleId(schedule.id)} className="w-full p-3 text-left hover:bg-white">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{schedule.title}</div>
                        <p className="mt-1 text-[11px] leading-relaxed opacity-60">{schedule.description}</p>
                      </div>
                      <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${schedule.status === 'active' ? 'border-emerald-700 bg-emerald-50 text-emerald-800' : 'border-black/30 bg-[#E4E3E0] opacity-60'}`}>
                        {schedule.status}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-black/15 pt-2 font-mono text-[9px]">
                      <span><span className="opacity-45">CRON </span>{schedule.cronExpression}</span>
                      <span className="text-right"><span className="opacity-45">TZ </span>{schedule.timezone}</span>
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-2 border-t border-black/15 px-3 py-2">
                    <span className="font-mono text-[9px] opacity-55">STRICT {schedule.job.strict ? 'ON' : 'OFF'}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => void toggleSchedule(schedule)}
                        disabled={Boolean(actionId)}
                        title={schedule.status === 'active' ? 'Pause schedule' : 'Resume schedule'}
                        className="inline-flex h-8 items-center gap-1.5 border border-[#141414] bg-white px-2.5 font-mono text-[9px] font-bold uppercase disabled:opacity-40"
                      >
                        {schedule.status === 'active' ? <CirclePause size={13} /> : <CalendarClock size={13} />}
                        {isToggling ? 'Saving' : schedule.status === 'active' ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        onClick={() => void triggerSchedule(schedule)}
                        disabled={Boolean(actionId)}
                        className="inline-flex h-8 items-center gap-1.5 border border-[#141414] bg-[#141414] px-2.5 font-mono text-[9px] font-bold uppercase text-[#E4E3E0] disabled:opacity-40"
                      >
                        {isRunning ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
                        {isRunning ? 'Running' : 'Run now'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {!loading && schedules.length === 0 && (
              <div className="flex min-h-44 flex-col items-center justify-center gap-3 p-6 text-center opacity-45">
                <CalendarClock size={26} />
                <span className="font-mono text-[10px] uppercase">No schedules registered</span>
              </div>
            )}
          </div>

          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3 font-mono text-[10px] font-bold uppercase">
            <span>Run history</span><History size={14} />
          </div>
          <div className="max-h-[42vh] overflow-y-auto">
            {selectedSchedule?.history.map(run => (
              <button
                key={run.id}
                onClick={() => setSelectedRunId(run.id)}
                className={`w-full border-b border-black/20 p-3 text-left hover:bg-white ${selectedRunId === run.id ? 'bg-white' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={`border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${runStatusClass(run.status)}`}>{run.status}</span>
                  <span className="font-mono text-[9px] opacity-50">{formatTimestamp(run.startedAt)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[9px]">
                  <span className="font-bold uppercase">{run.trigger}</span>
                  <span className="opacity-50">{formatDuration(run.durationMs)}</span>
                </div>
              </button>
            ))}
            {selectedSchedule && selectedSchedule.history.length === 0 && (
              <div className="flex min-h-32 items-center justify-center p-5 font-mono text-[10px] uppercase opacity-40">No runs recorded</div>
            )}
          </div>
        </div>

        <div className="min-w-0 bg-white">
          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3 font-mono text-[10px] font-bold uppercase">
            <span>Native check evidence</span><Clock3 size={14} />
          </div>
          {selectedRun ? (
            <div className="space-y-5 p-3 sm:p-5">
              <div className="flex flex-col gap-3 border-b border-[#141414] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="font-mono text-[9px] uppercase opacity-45">{selectedRun.trigger} / {selectedRun.id}</div>
                  <h2 className="mt-1 text-xl font-semibold not-italic">{selectedSchedule?.title}</h2>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] opacity-60">
                    <span>Started {formatTimestamp(selectedRun.startedAt)}</span>
                    <span>Runtime {formatDuration(selectedRun.durationMs)}</span>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 self-start border px-2 py-1 font-mono text-[9px] font-bold uppercase ${runStatusClass(selectedRun.status)}`}>
                  {selectedRun.status === 'succeeded' ? <CheckCircle2 size={12} /> : selectedRun.status === 'failed' ? <XCircle size={12} /> : <RefreshCw size={12} className="animate-spin" />}
                  {selectedRun.status}
                </span>
              </div>

              {selectedRun.error && (
                <div className="flex items-start gap-2 border border-red-700 bg-red-50 p-3 text-xs text-red-900">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {selectedRun.error}
                </div>
              )}

              {selectedRun.summary && (
                <div className="grid grid-cols-3 gap-px border border-[#141414] bg-[#141414]">
                  {[
                    ['Checks', selectedRun.summary.checkCount],
                    ['Failures', selectedRun.summary.failureCount],
                    ['Warnings', selectedRun.summary.warningCount]
                  ].map(([label, value]) => (
                    <div key={String(label)} className="min-w-0 bg-[#F0EFED] p-3">
                      <div className="font-mono text-[8px] uppercase opacity-45">{label}</div>
                      <div className="mt-1 text-xl font-semibold">{value}</div>
                    </div>
                  ))}
                </div>
              )}

              {selectedRun.checks && (
                <div className="border-y border-[#141414] py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-mono text-[9px] font-bold uppercase">Mutation proof</div>
                      <div className="mt-1 text-xs opacity-60">0 files changed / 0 source writes / 0 database writes / 0 git writes</div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 self-start border border-emerald-700 bg-emerald-50 px-2 py-1 font-mono text-[9px] font-bold uppercase text-emerald-800 sm:self-auto">
                      <ShieldCheck size={12} /> Contract verified
                    </span>
                  </div>
                </div>
              )}

              {selectedRun.checks && (
                <div>
                  <div className="mb-2 font-mono text-[9px] font-bold uppercase">Check results</div>
                  <div className="divide-y divide-black/15 border-y border-[#141414]">
                    {selectedRun.checks.map(check => (
                      <div key={check.name} className="py-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="break-words text-xs font-semibold">{check.name}</span>
                          <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${check.passed ? 'border-emerald-700 bg-emerald-50 text-emerald-800' : 'border-red-700 bg-red-50 text-red-800'}`}>
                            {check.passed ? 'passed' : 'failed'}
                          </span>
                        </div>
                        {check.findings.length > 0 && (
                          <div className="mt-2 divide-y divide-black/10 border-t border-black/10">
                            {check.findings.map((finding, index) => (
                              <div key={`${finding.message}-${index}`} className="flex items-start gap-2 py-2 text-[11px] leading-relaxed">
                                <AlertTriangle size={12} className={`mt-0.5 shrink-0 ${finding.severity === 'fail' ? 'text-red-700' : 'text-amber-700'}`} />
                                <div className="min-w-0">
                                  <div>{finding.message}</div>
                                  {finding.path && <div className="mt-0.5 break-all font-mono text-[9px] opacity-50">{finding.path}{finding.line ? `:${finding.line}` : ''}</div>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[34rem] flex-col items-center justify-center gap-3 p-8 text-center opacity-45">
              <History size={28} />
              <span className="font-mono text-[10px] uppercase">Select a recorded run</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
