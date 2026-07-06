import { db } from './db';
import { runAgentTask } from './agents';
import { Task } from '../src/types';

let schedulerInterval: NodeJS.Timeout | null = null;

export function startScheduler() {
  if (schedulerInterval) return;

  console.log('[Scheduler Service] HERMES background automation engine started.');
  
  schedulerInterval = setInterval(async () => {
    const schedules = db.getSchedules();
    const now = new Date();

    for (const sched of schedules) {
      if (sched.status !== 'active') continue;

      const nextRunTime = sched.nextRun ? new Date(sched.nextRun) : null;
      if (nextRunTime && nextRunTime <= now) {
        // Trigger scheduled job!
        console.log(`[Scheduler Service] Triggering automated job: "${sched.title}"`);
        
        // Create an automated task
        const newTaskId = `task-auto-${Date.now()}`;
        const autoTask: Task = {
          id: newTaskId,
          projectId: sched.taskConfig.projectId,
          title: `[AUTOMATED] ${sched.taskConfig.title}`,
          description: sched.taskConfig.description,
          agentId: sched.agentId,
          status: 'pending',
          mode: sched.taskConfig.mode as any,
          mcpProfileId: 'profile-standard',
          createdTime: new Date().toISOString(),
          updatedTime: new Date().toISOString(),
          logs: [
            `[HERMES Scheduler] Automated trigger activated by rule: "${sched.title}"`,
            `[HERMES Scheduler] Dispatching job to worker container associated with Agent: ${sched.agentId}`
          ]
        };

        db.addTask(autoTask);
        
        // Async invoke the agent run
        runAgentTask(newTaskId).catch(err => {
          console.error(`[Scheduler Service] Scheduled run ${newTaskId} failed:`, err);
        });

        // Update schedule next execution time (add 24h as a standard mock increment)
        const newNextRun = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        db.updateSchedule(sched.id, {
          lastRun: now.toISOString(),
          nextRun: newNextRun.toISOString()
        });

        db.addAuditLog({
          id: `audit-sched-${Date.now()}`,
          timestamp: now.toISOString(),
          level: 'info',
          category: 'task',
          message: `Scheduled automation rule triggered job: "${sched.title}"`,
          taskId: newTaskId,
          agentId: sched.agentId
        });
      }
    }
  }, 10000); // Check every 10 seconds
}

export function stopScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('[Scheduler Service] HERMES background automation engine stopped.');
  }
}
