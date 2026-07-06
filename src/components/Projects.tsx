import React, { useState } from 'react';
import { FolderPlus, GitBranch, Terminal, RefreshCw, Trash2, Globe, ExternalLink } from 'lucide-react';
import { Project } from '../types';

interface ProjectsProps {
  projects: Project[];
  onCreateProject: (name: string, description: string, remoteUrl: string) => void;
  onResetProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onSelectProject: (p: Project) => void;
}

export default function Projects({ projects, onCreateProject, onResetProject, onDeleteProject, onSelectProject }: ProjectsProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProject(name, description, remoteUrl);
    setName('');
    setDescription('');
    setRemoteUrl('');
    setShowAddForm(false);
  };

  const handleReset = async (id: string) => {
    if (!confirm('Are you absolutely sure you want to reset this workspace directory? All uncommitted files, agent drafts, and transient modifications will be deleted.')) return;
    setLoadingId(id);
    await onResetProject(id);
    setLoadingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Workspace Registry</h1>
          <p className="text-gray-400 text-sm mt-1">
            Sandbox folders under <code className="font-mono text-zinc-300">/workspaces/</code> map directly to containerized agent job runners.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="mt-4 sm:mt-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs font-mono tracking-wide rounded transition flex items-center gap-2 self-start"
        >
          <FolderPlus size={16} /> REGISTER WORKSPACE
        </button>
      </div>

      {/* Form: Add Project */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider">Mount New Isolated Codebase</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Workspace Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. secure-token-vault"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">GitHub Remote URL (Optional)</label>
              <input
                type="text"
                placeholder="git@github.com:org/repo.git"
                value={remoteUrl}
                onChange={e => setRemoteUrl(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Functional Description</label>
            <textarea
              placeholder="Provide a clear description for the agent worker's initial system prompt context..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700"
            />
          </div>

          <div className="flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-gray-300 rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded"
            >
              Initialize Sandbox
            </button>
          </div>
        </form>
      )}

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {projects.map(proj => (
          <div key={proj.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col justify-between hover:border-zinc-700 transition">
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-semibold text-base">{proj.name}</h3>
                  <code className="text-gray-500 text-[10px] font-mono tracking-wider block mt-1">PATH: /workspaces/{proj.path}</code>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-850 text-zinc-400 font-mono border border-zinc-800">
                  GIT: ACTIVE
                </span>
              </div>

              <p className="text-gray-400 text-xs line-clamp-3">{proj.description}</p>

              {/* Git Status Metadata Panel */}
              <div className="bg-zinc-950 border border-zinc-850 rounded p-3 text-[11px] font-mono text-gray-400 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <GitBranch size={12} className="text-purple-400" />
                  <span className="text-gray-500">Branch:</span>
                  <span className="text-white font-semibold">{proj.branch}</span>
                  <span className="text-gray-600">({proj.commitHash.slice(0, 7)})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Globe size={12} className="text-gray-500" />
                  <span className="text-gray-500">Remote:</span>
                  <span className="text-gray-400 truncate hover:text-white cursor-pointer select-all flex items-center gap-0.5 max-w-[240px]">
                    {proj.remoteUrl} <ExternalLink size={10} />
                  </span>
                </div>
                <div className="pt-1.5 border-t border-zinc-900 grid grid-cols-3 gap-2 text-[10px] text-center">
                  <div className="p-1.5 bg-zinc-900 rounded">
                    <div className="text-white font-semibold">{proj.gitStatus.modified.length}</div>
                    <div className="text-gray-500 uppercase font-mono text-[9px]">Modified</div>
                  </div>
                  <div className="p-1.5 bg-zinc-900 rounded">
                    <div className="text-white font-semibold">{proj.gitStatus.untracked.length}</div>
                    <div className="text-gray-500 uppercase font-mono text-[9px]">Untracked</div>
                  </div>
                  <div className="p-1.5 bg-zinc-900 rounded">
                    <div className="text-emerald-400 font-semibold">{proj.gitStatus.clean ? 'CLEAN' : 'DIRTY'}</div>
                    <div className="text-gray-500 uppercase font-mono text-[9px]">Status</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between mt-6 pt-4 border-t border-zinc-800/60">
              <button
                onClick={() => onSelectProject(proj)}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-white font-medium text-xs font-mono rounded transition flex items-center gap-1"
              >
                <Terminal size={14} /> EXPLORE WORKSPACE
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleReset(proj.id)}
                  disabled={loadingId === proj.id}
                  title="Reset files to initial pristine snapshot"
                  className="p-1.5 bg-zinc-850 hover:bg-zinc-800 text-amber-400 hover:text-amber-300 rounded border border-zinc-800 transition"
                >
                  <RefreshCw size={14} className={loadingId === proj.id ? 'animate-spin' : ''} />
                </button>
                <button
                  onClick={() => onDeleteProject(proj.id)}
                  title="Purge workspace completely"
                  className="p-1.5 bg-zinc-850 hover:bg-red-950 text-red-400 hover:text-red-300 rounded border border-zinc-800 hover:border-red-900 transition"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
