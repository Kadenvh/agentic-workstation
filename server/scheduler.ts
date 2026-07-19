import { db } from './db';
import { calculateNextRun, runDocOpsCheck } from './docops-jobs';
import { ScheduleRun, ScheduledTask } from '../src/types';

const TICK_MS = 10_000;
const HISTORY_LIMIT = 12;

let schedulerInterval: NodeJS.Timeout | null = null;
let tickInFlight = false;
const activeRuns = new Map<string, Promise<ScheduleRun>>();

export class ScheduleNotFoundError extends Error {}
export class ScheduleBusyError extends Error {}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function nextRun(schedule: ScheduledTask, currentDate = new Date()): string {
  return calculateNextRun(schedule.cronExpression, schedule.timezone, currentDate);
}

function withRun(history: ScheduleRun[], run: ScheduleRun): ScheduleRun[] {
  return [run, ...history.filter(item => item.id !== run.id)].slice(0, HISTORY_LIMIT);
}

function initializeNextRuns(): void {
  const now = new Date();
  for (const schedule of db.getSchedules()) {
    if (schedule.status !== 'active') continue;
    try {
      db.updateSchedule(schedule.id, { nextRun: nextRun(schedule, now) });
    } catch (error) {
      db.updateSchedule(schedule.id, { status: 'paused', nextRun: undefined });
      db.addAuditLog({
        id: `audit-schedule-invalid-${Date.now()}`,
        timestamp: now.toISOString(),
        level: 'warn',
        category: 'policy',
        message: `Paused invalid DocOps schedule "${schedule.title}": ${errorMessage(error)}`
      });
    }
  }
}

async function executeSchedule(schedule: ScheduledTask, trigger: ScheduleRun['trigger']): Promise<ScheduleRun> {
  const started = new Date();
  const running: ScheduleRun = {
    id: `run-${schedule.id}-${started.getTime()}`,
    trigger,
    status: 'running',
    startedAt: started.toISOString()
  };
  db.updateSchedule(schedule.id, { history: withRun(schedule.history, running) });

  let completed: ScheduleRun;
  try {
    const result = await runDocOpsCheck(schedule.job.strict);
    completed = {
      ...running,
      status: result.status,
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - started.getTime(),
      summary: result.summary,
      checks: result.checks
    };
  } catch (error) {
    completed = {
      ...running,
      status: 'failed',
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - started.getTime(),
      error: errorMessage(error)
    };
  }

  const current = db.getSchedules().find(item => item.id === schedule.id) || schedule;
  const updates: Partial<ScheduledTask> = {
    lastRun: completed.completedAt,
    history: withRun(current.history, completed),
    nextRun: current.status === 'active' ? nextRun(current, new Date(completed.completedAt)) : undefined
  };
  db.updateSchedule(schedule.id, updates);
  db.addAuditLog({
    id: `audit-schedule-${Date.now()}`,
    timestamp: completed.completedAt,
    level: completed.status === 'succeeded' ? 'info' : 'warn',
    category: 'task',
    message: `DocOps ${trigger} check ${completed.status}: "${schedule.title}"`
  });
  return completed;
}

export function triggerScheduleNow(id: string, trigger: ScheduleRun['trigger'] = 'manual'): Promise<ScheduleRun> {
  const schedule = db.getSchedules().find(item => item.id === id);
  if (!schedule) throw new ScheduleNotFoundError(`Schedule not found: ${id}`);
  if (activeRuns.has(id)) throw new ScheduleBusyError(`Schedule is already running: ${id}`);
  const run = executeSchedule(schedule, trigger).finally(() => activeRuns.delete(id));
  activeRuns.set(id, run);
  return run;
}

export function setScheduleStatus(id: string, status: ScheduledTask['status']): ScheduledTask {
  const schedule = db.getSchedules().find(item => item.id === id);
  if (!schedule) throw new ScheduleNotFoundError(`Schedule not found: ${id}`);
  db.updateSchedule(id, {
    status,
    nextRun: status === 'active' ? nextRun(schedule) : undefined
  });
  return db.getSchedules().find(item => item.id === id)!;
}

async function schedulerTick(): Promise<void> {
  if (tickInFlight) return;
  tickInFlight = true;
  try {
    const now = new Date();
    for (const schedule of db.getSchedules()) {
      if (schedule.status !== 'active' || activeRuns.has(schedule.id)) continue;
      const dueAt = schedule.nextRun ? new Date(schedule.nextRun) : null;
      if (!dueAt || Number.isNaN(dueAt.getTime())) {
        db.updateSchedule(schedule.id, { nextRun: nextRun(schedule, now) });
        continue;
      }
      if (dueAt <= now) await triggerScheduleNow(schedule.id, 'scheduled');
    }
  } finally {
    tickInFlight = false;
  }
}

export function startScheduler(): void {
  if (schedulerInterval) return;
  initializeNextRuns();
  schedulerInterval = setInterval(() => {
    void schedulerTick().catch(error => console.error('[DocOps Scheduler] Tick failed:', error));
  }, TICK_MS);
  console.log('[DocOps Scheduler] Read-only health scheduler started.');
}

export function stopScheduler(): void {
  if (!schedulerInterval) return;
  clearInterval(schedulerInterval);
  schedulerInterval = null;
  console.log('[DocOps Scheduler] Read-only health scheduler stopped.');
}
