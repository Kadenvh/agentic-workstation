import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Code,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Terminal,
  X
} from 'lucide-react';
import { ApprovalRequest, Project, Task } from '../types';

interface ApprovalCenterProps {
  projects: Project[];
  tasks: Task[];
  onApprove: (taskId: string, diffId: string, allowedCommands: string[]) => Promise<void>;
  onReject: (taskId: string, diffId: string, feedback: string) => Promise<void>;
}

async function readApprovals(response: Response): Promise<ApprovalRequest[]> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Approval endpoint returned a non-JSON response');
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'error' in payload
      ? String((payload as { error: unknown }).error)
      : `Approval request failed with status ${response.status}`;
    throw new Error(message);
  }
  if (!Array.isArray(payload)) throw new Error('Approval endpoint returned an invalid queue');
  return payload as ApprovalRequest[];
}

export default function ApprovalCenter({ projects, tasks, onApprove, onReject }: ApprovalCenterProps) {
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [selectedCommands, setSelectedCommands] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const [action, setAction] = useState<'approve' | 'reject' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const data = await readApprovals(await fetch('/api/approvals'));
      setApprovals(data);
      setSelectedApproval(current => {
        if (!current) return data[0] || null;
        return data.find(item => item.id === current.id) || data[0] || null;
      });
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Review queue failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApprovals();
  }, [loadApprovals, tasks]);

  useEffect(() => {
    setSelectedCommands(selectedApproval?.proposedCommands || []);
    setFeedback('');
  }, [selectedApproval?.id]);

  const handleCommandToggle = (command: string) => {
    setSelectedCommands(current => current.includes(command)
      ? current.filter(item => item !== command)
      : [...current, command]);
  };

  const handleApprove = async () => {
    if (!selectedApproval) return;
    setAction('approve');
    setError('');
    try {
      await onApprove(selectedApproval.taskId, selectedApproval.diffId, selectedCommands);
      await loadApprovals();
    } catch (approvalError) {
      setError(approvalError instanceof Error ? approvalError.message : 'Approval failed');
    } finally {
      setAction(null);
    }
  };

  const handleReject = async () => {
    if (!selectedApproval || !feedback.trim()) return;
    setAction('reject');
    setError('');
    try {
      await onReject(selectedApproval.taskId, selectedApproval.diffId, feedback.trim());
      await loadApprovals();
    } catch (rejectionError) {
      setError(rejectionError instanceof Error ? rejectionError.message : 'Rejection failed');
    } finally {
      setAction(null);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      <section className="flex flex-col gap-4 border-b border-[#141414] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest opacity-55">Lab mutation boundary</div>
          <h1 className="mt-1 text-2xl font-semibold leading-tight">Sandbox Approvals</h1>
          <p className="mt-1 text-sm opacity-65">{approvals.length} pending file {approvals.length === 1 ? 'change' : 'changes'}</p>
        </div>
        <button
          onClick={() => void loadApprovals()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start border border-[#141414] bg-[#141414] px-3 py-2 text-xs font-mono font-bold text-[#E4E3E0] disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </section>

      {error && <div className="border border-red-700 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <section className="grid min-h-[34rem] grid-cols-1 gap-px border border-[#141414] bg-[#141414] lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,2.2fr)]">
        <div className="min-w-0 bg-[#F0EFED]">
          <div className="flex h-10 items-center justify-between border-b border-[#141414] bg-[#CEC9C2] px-3 font-mono text-[10px] font-bold uppercase">
            <span>Pending diffs</span><span>{approvals.length}</span>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {approvals.map(approval => {
              const project = projects.find(item => item.id === approval.projectId);
              const selected = selectedApproval?.id === approval.id;
              return (
                <button
                  key={approval.id}
                  onClick={() => setSelectedApproval(approval)}
                  className={`w-full border-b border-black/20 p-3 text-left transition hover:bg-white ${selected ? 'bg-white' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-xs font-semibold leading-snug">{approval.title}</span>
                    <span className="shrink-0 border border-amber-700 bg-amber-50 px-1.5 py-0.5 font-mono text-[8px] font-bold text-amber-800">PENDING</span>
                  </div>
                  <div className="mt-2 truncate font-mono text-[9px] opacity-60">{approval.diffBlock.filePath}</div>
                  <div className="mt-2 flex justify-between gap-3 border-t border-black/10 pt-2 font-mono text-[9px] opacity-45">
                    <span className="truncate">{project?.name || 'Sandbox'}</span>
                    <span className="shrink-0">{new Date(approval.createdTime).toLocaleString()}</span>
                  </div>
                </button>
              );
            })}
            {!loading && approvals.length === 0 && (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center opacity-45">
                <ShieldAlert size={28} />
                <span className="font-mono text-[10px] uppercase">Queue clear</span>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 bg-white">
          {selectedApproval ? (
            <div className="space-y-5 p-3 sm:p-5">
              <div className="flex flex-col gap-2 border-b border-[#141414] pb-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><Code size={15} /> Proposed change</h2>
                  <div className="mt-1 truncate font-mono text-[10px] opacity-55">{selectedApproval.diffBlock.filePath}</div>
                </div>
                <span className="font-mono text-[9px] opacity-50">{selectedApproval.diffId}</span>
              </div>

              <div className="grid grid-cols-1 gap-px border border-[#141414] bg-[#141414] xl:grid-cols-2">
                <div className="min-w-0 bg-[#FFF5F3]">
                  <div className="border-b border-[#141414] px-3 py-2 font-mono text-[9px] font-bold uppercase text-red-800">Current</div>
                  <pre className="h-72 overflow-auto whitespace-pre p-3 font-mono text-[10px] leading-relaxed text-red-950">{selectedApproval.diffBlock.originalBlock || '// New file'}</pre>
                </div>
                <div className="min-w-0 bg-[#F1FAF4]">
                  <div className="border-b border-[#141414] px-3 py-2 font-mono text-[9px] font-bold uppercase text-emerald-800">Proposed</div>
                  <pre className="h-72 overflow-auto whitespace-pre p-3 font-mono text-[10px] leading-relaxed text-emerald-950">{selectedApproval.diffBlock.modifiedBlock}</pre>
                </div>
              </div>

              {selectedApproval.proposedCommands.length > 0 && (
                <div className="border-y border-[#141414] py-3">
                  <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase"><Terminal size={13} /> Command authorizations</div>
                  <div className="space-y-1.5">
                    {selectedApproval.proposedCommands.map(command => (
                      <label key={command} className="flex cursor-pointer items-start gap-3 border border-black/20 bg-[#F0EFED] p-2.5 text-xs">
                        <input
                          type="checkbox"
                          checked={selectedCommands.includes(command)}
                          onChange={() => handleCommandToggle(command)}
                          className="mt-0.5 h-4 w-4 shrink-0"
                        />
                        <code className="min-w-0 break-all">{command}</code>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="review-feedback" className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase"><MessageSquare size={13} /> Revision feedback</label>
                  <textarea
                    id="review-feedback"
                    value={feedback}
                    onChange={event => setFeedback(event.target.value)}
                    rows={4}
                    className="w-full resize-y border border-[#141414] bg-white p-3 font-mono text-xs"
                    placeholder="Required when rejecting"
                  />
                  <button
                    onClick={handleReject}
                    disabled={Boolean(action) || !feedback.trim()}
                    className="inline-flex w-full items-center justify-center gap-2 border border-red-800 bg-red-50 px-3 py-2.5 font-mono text-xs font-bold text-red-900 disabled:opacity-40"
                  >
                    {action === 'reject' ? <LoaderCircle size={14} className="animate-spin" /> : <X size={14} />} Reject change
                  </button>
                </div>

                <div className="flex flex-col justify-end border-l-0 border-black/20 md:border-l md:pl-5">
                  <div className="mb-3 font-mono text-[10px] leading-relaxed opacity-55">Selected command approvals are recorded for the delegated runner. This interface does not open an interactive shell.</div>
                  <button
                    onClick={handleApprove}
                    disabled={Boolean(action)}
                    className="inline-flex w-full items-center justify-center gap-2 border border-[#141414] bg-[#141414] px-3 py-3 font-mono text-xs font-bold text-[#E4E3E0] disabled:opacity-40"
                  >
                    {action === 'approve' ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />} Approve selected diff
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[34rem] flex-col items-center justify-center gap-3 p-8 text-center opacity-45">
              <ShieldAlert size={34} />
              <span className="font-mono text-[10px] uppercase">No pending review selected</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
