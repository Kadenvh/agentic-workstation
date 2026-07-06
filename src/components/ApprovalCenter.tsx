import React, { useState, useEffect } from 'react';
import { Check, X, ShieldAlert, Code, Terminal, CheckSquare, MessageSquare, ListCollapse, RefreshCw } from 'lucide-react';
import { Project, Task, ApprovalRequest } from '../types';

interface ApprovalCenterProps {
  projects: Project[];
  tasks: Task[];
  onApprove: (taskId: string, allowedCommands: string[]) => void;
  onReject: (taskId: string, feedback: string) => void;
}

export default function ApprovalCenter({ projects, tasks, onApprove, onReject }: ApprovalCenterProps) {
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [selectedCommands, setSelectedCommands] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadApprovals();
  }, [tasks]);

  const loadApprovals = () => {
    fetch('/api/approvals')
      .then(res => res.json())
      .then(data => {
        setApprovals(data);
        if (data.length > 0 && (!selectedApproval || !data.find((x: any) => x.id === selectedApproval.id))) {
          setSelectedApproval(data[0]);
          setSelectedCommands(data[0].proposedCommands || []);
        } else if (selectedApproval) {
          const fresh = data.find((x: any) => x.id === selectedApproval.id);
          if (fresh) setSelectedApproval(fresh);
        }
      })
      .catch(() => {});
  };

  const handleCommandToggle = (cmd: string) => {
    if (selectedCommands.includes(cmd)) {
      setSelectedCommands(selectedCommands.filter(x => x !== cmd));
    } else {
      setSelectedCommands([...selectedCommands, cmd]);
    }
  };

  const handleApprove = async () => {
    if (!selectedApproval) return;
    setLoading(true);
    await onApprove(selectedApproval.taskId, selectedCommands);
    setLoading(false);
    loadApprovals();
  };

  const handleReject = async () => {
    if (!selectedApproval || !feedback.trim()) {
      alert('Please provide feedback for revisions to guide the agent.');
      return;
    }
    setLoading(true);
    await onReject(selectedApproval.taskId, feedback);
    setFeedback('');
    setLoading(false);
    loadApprovals();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Staged Approvals Center</h1>
          <p className="text-gray-400 text-sm mt-1">
            Carefully review proposed agent code diffs, authorize CLI commands, or trigger iterative revision loops.
          </p>
        </div>
        <button
          onClick={loadApprovals}
          className="mt-4 sm:mt-0 p-2 bg-zinc-800 hover:bg-zinc-750 border border-zinc-700 text-zinc-300 rounded font-bold text-xs flex items-center gap-2 font-mono"
        >
          <RefreshCw size={14} /> REFRESH STAGED QUEUE
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left column: Staged diff queue */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block mb-2 px-2 font-bold">Staged Diff Requests</span>
          {approvals.map(app => {
            const pr = projects.find(x => x.id === app.projectId);
            return (
              <button
                key={app.id}
                onClick={() => {
                  setSelectedApproval(app);
                  setSelectedCommands(app.proposedCommands || []);
                }}
                className={`w-full text-left p-3 rounded-lg border transition flex flex-col gap-2 ${
                  selectedApproval?.id === app.id
                    ? 'bg-zinc-950 border-emerald-500/30'
                    : 'bg-transparent border-transparent text-gray-400 hover:bg-zinc-850 hover:text-white'
                }`}
              >
                <div className="flex items-start justify-between w-full">
                  <div>
                    <span className="text-xs font-semibold text-white block line-clamp-1">{app.title}</span>
                    <span className="text-[9px] text-gray-500 font-mono mt-0.5 block">File: {app.diffBlock.filePath}</span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[8px] font-mono bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
                    STAGED
                  </span>
                </div>
                <div className="flex justify-between items-center text-[9px] font-mono text-gray-500 border-t border-zinc-800/40 pt-1 w-full">
                  <span>Project: {pr?.name || 'Sandbox'}</span>
                  <span>{new Date(app.createdTime).toLocaleTimeString()}</span>
                </div>
              </button>
            );
          })}
          {approvals.length === 0 && (
            <div className="text-center py-16 text-gray-500 text-xs font-mono">
              All code modifications merged! Diff queue is clear.
            </div>
          )}
        </div>

        {/* Right column: Comparison view & revision control */}
        <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 overflow-y-auto h-full space-y-6">
          {selectedApproval ? (
            <>
              {/* Box 1: File Diff Comparison Block */}
              <div className="space-y-3">
                <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
                  <div>
                    <h2 className="text-white text-xs font-semibold font-mono uppercase tracking-wider flex items-center gap-1.5">
                      <Code size={14} className="text-emerald-400" /> Code comparison block
                    </h2>
                    <span className="text-gray-500 text-[10px] font-mono mt-0.5 block">
                      Target File: <code className="text-zinc-300 font-semibold">{selectedApproval.diffBlock.filePath}</code>
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-purple-500/10 border border-purple-500/20 text-purple-400 font-semibold">
                    DIFF DETECTED
                  </span>
                </div>

                {/* Styled diff block visualization */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Original code block */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] uppercase font-mono text-gray-500 font-semibold block">Original Codebase Lines</span>
                    <pre className="bg-red-950/20 border border-red-900/30 text-red-200 text-[11px] font-mono p-4 rounded-lg leading-relaxed overflow-x-auto h-[260px] select-all">
                      {selectedApproval.diffBlock.originalBlock || '// [Code block was empty / Created file]'}
                    </pre>
                  </div>

                  {/* Proposed code block */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] uppercase font-mono text-gray-500 font-semibold block">Proposed Modifications</span>
                    <pre className="bg-emerald-950/20 border border-emerald-900/30 text-emerald-200 text-[11px] font-mono p-4 rounded-lg leading-relaxed overflow-x-auto h-[260px] select-all">
                      {selectedApproval.diffBlock.modifiedBlock}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Box 2: Proposed CLI Commands checkbox list */}
              {selectedApproval.proposedCommands && selectedApproval.proposedCommands.length > 0 && (
                <div className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-3 font-mono">
                  <span className="text-[10px] uppercase font-bold text-gray-400 flex items-center gap-1.5">
                    <Terminal size={12} className="text-sky-400" /> Select commands to authorize
                  </span>

                  <div className="space-y-2">
                    {selectedApproval.proposedCommands.map(cmd => (
                      <label key={cmd} className="flex items-center gap-3 bg-zinc-900 p-2.5 rounded border border-zinc-850/60 hover:border-zinc-700 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={selectedCommands.includes(cmd)}
                          onChange={() => handleCommandToggle(cmd)}
                          className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 focus:ring-0 cursor-pointer h-4 w-4 shrink-0"
                        />
                        <code className="text-gray-300 font-bold shrink-0">{cmd}</code>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Box 3: Revision Feedback & Controls */}
              <div className="border-t border-zinc-800/80 pt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Feedback form */}
                <div className="space-y-3">
                  <span className="text-xs uppercase font-mono text-gray-400 font-bold block flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-amber-400" /> Revision Feedbacks / Reject
                  </span>
                  
                  <textarea
                    placeholder="e.g. Please optimize the Rotating Salt salt factor to use dynamic configuration variables..."
                    value={feedback}
                    onChange={e => setFeedback(e.target.value)}
                    rows={3}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700 font-mono"
                  />

                  <button
                    onClick={handleReject}
                    disabled={loading || !feedback.trim()}
                    className="w-full py-2 bg-red-950/20 hover:bg-red-950 text-red-400 hover:text-red-300 border border-red-900/40 disabled:bg-zinc-900 disabled:text-gray-600 disabled:border-zinc-850 font-semibold text-xs font-mono rounded transition flex items-center justify-center gap-1.5"
                  >
                    <X size={12} /> DISPATCH REVISION CYCLE
                  </button>
                </div>

                {/* Approve block */}
                <div className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <span className="text-xs uppercase font-mono text-emerald-400 font-bold block">Authorize Changes</span>
                    <p className="text-gray-400 text-[11px] leading-relaxed font-mono">
                      Clicking merge commits changes to the container workspace file system and spawns authorized validation command tasks in the background.
                    </p>
                  </div>

                  <button
                    onClick={handleApprove}
                    disabled={loading}
                    className="w-full py-2.5 mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs font-mono rounded transition flex items-center justify-center gap-1.5 shadow"
                  >
                    <Check size={14} /> APPROVE & MERGE CHANGES
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center h-full">
              <ShieldAlert size={48} className="text-zinc-700" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Staged Queue Empty</h2>
              <p className="text-gray-500 text-xs mt-1">There are no agent code modifications awaiting manual merge approval.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
