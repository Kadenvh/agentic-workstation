import { BookOpen, Terminal, Code, Settings, ShieldAlert, CheckSquare } from 'lucide-react';

export default function DocCenter() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Workstation Documentation</h1>
          <p className="text-gray-400 text-sm mt-1">
            Setting up your local environment, container orchestration, and WSL2 host integrations.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] overflow-y-auto pr-1">
        {/* Main docs column */}
        <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-6">
          <div className="space-y-3 font-mono">
            <h2 className="text-white text-base font-bold border-b border-zinc-800 pb-2 flex items-center gap-1.5 uppercase">
              <BookOpen size={16} className="text-emerald-400" /> Windows 11 / WSL2 Setup Guide
            </h2>
            <p className="text-gray-300 text-xs leading-relaxed">
              To operate this agent workstation natively on your Windows 11 host with Docker Desktop and WSL2, follow these steps to map directories and permissions safely.
            </p>
          </div>

          <div className="space-y-4 font-mono text-xs">
            <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-lg space-y-2">
              <span className="text-white font-semibold flex items-center gap-1.5 text-[12px]"><CheckSquare size={14} className="text-emerald-400" /> Step 1: Install Docker Desktop</span>
              <p className="text-gray-400 text-[11px] leading-relaxed">
                Ensure Docker Desktop is installed on Windows 11 and configured to use the **WSL2-based engine** (Settings &gt; General &gt; Use the WSL2 based engine).
              </p>
            </div>

            <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-lg space-y-2">
              <span className="text-white font-semibold flex items-center gap-1.5 text-[12px]"><CheckSquare size={14} className="text-emerald-400" /> Step 2: Establish Workspace Volume Bind</span>
              <p className="text-gray-400 text-[11px] leading-relaxed">
                Create a persistent workspace folder on your Windows host or inside WSL2 (e.g., <code className="text-zinc-300 bg-zinc-900 px-1 py-0.5 rounded">C:\agent-workspaces</code>). Map this directory to the guest container volume at:
              </p>
              <pre className="bg-zinc-900 p-2.5 rounded text-[10px] text-sky-400 border border-zinc-850">
                docker run -v C:\agent-workspaces:/workspaces -p 3000:3000 containerized-agent-workstation
              </pre>
            </div>

            <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-lg space-y-2">
              <span className="text-white font-semibold flex items-center gap-1.5 text-[12px]"><CheckSquare size={14} className="text-emerald-400" /> Step 3: Configure WSL2 File Permissions</span>
              <p className="text-gray-400 text-[11px] leading-relaxed">
                If files are written inside WSL2, make sure permissions permit node container access by setting metadata permissions inside <code className="text-zinc-300">/etc/wsl.conf</code>:
              </p>
              <pre className="bg-zinc-900 p-2.5 rounded text-[10px] text-zinc-400 border border-zinc-850">
                [automount]
                options = "metadata,umask=22,fmask=11"
              </pre>
            </div>
          </div>
        </div>

        {/* Sidebar help */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4 h-full font-mono">
          <span className="text-[9px] uppercase font-mono text-gray-500 block font-bold">Frequently Asked Questions</span>

          <div className="space-y-3.5 pt-2 text-xs text-gray-400 leading-relaxed">
            <div>
              <span className="text-white font-semibold block">Does this require tools installed globally?</span>
              <p className="text-gray-500 text-[11px] mt-1">
                No! All tools (Claude Code, Codex, Crush, Shells, Node) are completely containerized inside separate Docker containers. Windows 11 only serves as the browser GUI host.
              </p>
            </div>
            
            <div className="pt-2.5 border-t border-zinc-850">
              <span className="text-white font-semibold block">Are API Keys secure inside the sandbox?</span>
              <p className="text-gray-500 text-[11px] mt-1">
                Yes. API keys are loaded strictly server-side via Node Express and never transmitted to the browser iframe. Diffs are staged first for your manual approval.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
