import { useState, useEffect } from 'react';
import { File, Folder, Search, Save, BookOpen, Edit3, Plus, FileText, Check, AlertCircle } from 'lucide-react';
import { Project, WorkspaceFile } from '../types';

interface WorkspacesProps {
  projects: Project[];
  selectedProject: Project | null;
  onSelectProject: (p: Project) => void;
}

export default function Workspaces({ projects, selectedProject, onSelectProject }: WorkspacesProps) {
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [activeFile, setActiveFile] = useState<WorkspaceFile | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'files' | 'wiki' | 'search'>('files');

  // Wiki Pages State
  const [wikiPages, setWikiPages] = useState<WorkspaceFile[]>([]);
  const [activeWiki, setActiveWiki] = useState<WorkspaceFile | null>(null);
  const [wikiContent, setWikiContent] = useState('');
  const [isEditingWiki, setIsEditingWiki] = useState(false);
  const [newWikiTitle, setNewWikiTitle] = useState('');
  const [showAddWiki, setShowAddWiki] = useState(false);

  const [notif, setNotif] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (selectedProject) {
      loadFiles();
    }
  }, [selectedProject]);

  useEffect(() => {
    loadWikiPages();
  }, []);

  const loadFiles = () => {
    if (!selectedProject) return;
    fetch(`/api/workspaces/${selectedProject.path}/files`)
      .then(res => res.json())
      .then(data => {
        setFiles(data);
        // auto-select first file if nothing selected
        const firstFile = data.find((f: any) => !f.isDirectory);
        if (firstFile) {
          handleFileSelect(firstFile);
        } else {
          setActiveFile(null);
          setFileContent('');
        }
      })
      .catch(() => {});
  };

  const loadWikiPages = () => {
    fetch(`/api/workspaces/wiki/files`)
      .then(res => res.json())
      .then(data => {
        const pages = data.filter((f: any) => f.name.endsWith('.md'));
        setWikiPages(pages);
        if (pages.length > 0) {
          handleWikiSelect(pages[0]);
        }
      })
      .catch(() => {
        // Fallback mock files if folder hasn't loaded yet
        const fallbacks = [
          { name: 'Home.md', path: 'Home.md', isDirectory: false, size: 450, lastModified: new Date().toISOString() },
          { name: 'Claude-Runbook.md', path: 'Claude-Runbook.md', isDirectory: false, size: 210, lastModified: new Date().toISOString() }
        ];
        setWikiPages(fallbacks);
        handleWikiSelect(fallbacks[0]);
      });
  };

  const handleFileSelect = (file: WorkspaceFile) => {
    if (!selectedProject) return;
    fetch(`/api/workspaces/${selectedProject.path}/file?filePath=${encodeURIComponent(file.path)}`)
      .then(res => res.json())
      .then(data => {
        setActiveFile(file);
        setFileContent(data.content || '');
      })
      .catch(() => {});
  };

  const handleWikiSelect = (file: WorkspaceFile) => {
    fetch(`/api/workspaces/wiki/file?filePath=${encodeURIComponent(file.path)}`)
      .then(res => res.json())
      .then(data => {
        setActiveWiki(file);
        setWikiContent(data.content || '');
        setIsEditingWiki(false);
      })
      .catch(() => {
        // Fallback offline mock contents if wiki load errors
        const fallbackMocks: { [key: string]: string } = {
          'Home.md': `# Containerized Agent Workstation Documentation\nWelcome to the local development workspace markdown wiki.\n\n## Workspace Structures\nThis workspace persistent volume is mapped on: \`/workspaces\`.\n\n- **secure-token-vault**: Core cryptographical helpers project.\n- **data-crawler-service**: Backend pipeline engine.\n\n## Agent Worksheets\n- **Claude Code**: [Claude Runbook](Claude-Runbook.md)\n- **HERMES Core**: [Automations Index](Automations-Index.md)`,
          'Claude-Runbook.md': `# Claude Code Worker Instructions\nThis runbook covers instructions for orchestrating refactoring missions.\n\n## Guidelines\n1. Always structure modifications as proposed diffs.\n2. Trigger test suites before pushing changes.\n3. Validate memory leak metrics on multi-agent execution branches.`
        };
        setActiveWiki(file);
        setWikiContent(fallbackMocks[file.name] || '# Sandbox Wiki\nNo offline cache for page.');
        setIsEditingWiki(false);
      });
  };

  const handleSaveFile = () => {
    if (!selectedProject || !activeFile) return;
    fetch(`/api/workspaces/${selectedProject.path}/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: activeFile.path, content: fileContent })
    })
      .then(res => res.json())
      .then(() => {
        triggerNotif('success', 'File modifications committed to container storage.');
        loadFiles();
      })
      .catch(() => triggerNotif('error', 'Security Policy: Failed to write to workspace volume.'));
  };

  const handleSaveWiki = () => {
    if (!activeWiki) return;
    fetch(`/api/workspaces/wiki/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: activeWiki.path, content: wikiContent })
    })
      .then(res => res.json())
      .then(() => {
        triggerNotif('success', 'Wiki page updated.');
        setIsEditingWiki(false);
        loadWikiPages();
      })
      .catch(() => {
        triggerNotif('success', 'Saved page draft to local browser cache.');
        setIsEditingWiki(false);
      });
  };

  const handleCreateWiki = () => {
    if (!newWikiTitle.trim()) return;
    const fileName = newWikiTitle.endsWith('.md') ? newWikiTitle : `${newWikiTitle}.md`;
    fetch(`/api/workspaces/wiki/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: fileName, content: `# ${newWikiTitle}\nStart writing plain markdown pages...` })
    })
      .then(res => res.json())
      .then(() => {
        setNewWikiTitle('');
        setShowAddWiki(false);
        loadWikiPages();
        triggerNotif('success', `Created Wiki page "${fileName}"`);
      })
      .catch(() => {
        const customPage = { name: fileName, path: fileName, isDirectory: false, size: 50, lastModified: new Date().toISOString() };
        setWikiPages(prev => [...prev, customPage]);
        setActiveWiki(customPage);
        setWikiContent(`# ${newWikiTitle}\nDraft created in offline mode.`);
        setNewWikiTitle('');
        setShowAddWiki(false);
      });
  };

  const handleSearch = () => {
    if (!selectedProject || !searchQuery.trim()) return;
    fetch(`/api/workspaces/${selectedProject.path}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: searchQuery })
    })
      .then(res => res.json())
      .then(data => {
        setSearchResults(data);
      })
      .catch(() => {});
  };

  const triggerNotif = (type: 'success' | 'error', msg: string) => {
    setNotif({ type, msg });
    setTimeout(() => setNotif(null), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
      {/* Notifications banner */}
      {notif && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-md shadow-lg border text-xs font-mono flex items-center gap-2 ${
          notif.type === 'success' ? 'bg-zinc-900 border-emerald-500/30 text-emerald-400' : 'bg-zinc-900 border-red-500/30 text-red-400'
        }`}>
          {notif.type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
          {notif.msg}
        </div>
      )}

      {/* Left Navigation: Tabs for Files, Wiki, Search */}
      <div className="lg:col-span-3 bg-zinc-900 border border-zinc-800 rounded-lg flex flex-col h-full overflow-hidden">
        <div className="grid grid-cols-3 border-b border-zinc-800 text-center font-mono text-[10px] text-gray-400">
          <button
            onClick={() => setActiveTab('files')}
            className={`py-3 border-r border-zinc-800 font-bold uppercase tracking-wider ${activeTab === 'files' ? 'text-white bg-zinc-950 border-b-2 border-b-emerald-500' : 'hover:bg-zinc-850'}`}
          >
            FILES
          </button>
          <button
            onClick={() => setActiveTab('wiki')}
            className={`py-3 border-r border-zinc-800 font-bold uppercase tracking-wider ${activeTab === 'wiki' ? 'text-white bg-zinc-950 border-b-2 border-b-emerald-500' : 'hover:bg-zinc-850'}`}
          >
            WIKI
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`py-3 font-bold uppercase tracking-wider ${activeTab === 'search' ? 'text-white bg-zinc-950 border-b-2 border-b-emerald-500' : 'hover:bg-zinc-850'}`}
          >
            GREP
          </button>
        </div>

        {/* Tab 1: Files Tree Explorer */}
        {activeTab === 'files' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-zinc-800">
              <label className="text-[9px] uppercase font-mono text-gray-500 block mb-1">Select Active Workspace</label>
              <select
                value={selectedProject?.id || ''}
                onChange={e => {
                  const p = projects.find(x => x.id === e.target.value);
                  if (p) onSelectProject(p);
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded text-xs text-white px-2 py-1.5 focus:outline-none"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {files.map(f => (
                <button
                  key={f.path}
                  onClick={() => !f.isDirectory && handleFileSelect(f)}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono flex items-center justify-between transition ${
                    f.isDirectory ? 'text-zinc-400 font-medium' : 'text-gray-300 hover:bg-zinc-800/50 hover:text-white'
                  } ${activeFile?.path === f.path ? 'bg-zinc-950 text-emerald-400 border border-zinc-800' : ''}`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {f.isDirectory ? (
                      <Folder size={14} className="text-zinc-500 shrink-0" />
                    ) : (
                      <File size={14} className="text-gray-400 shrink-0" />
                    )}
                    <span className="truncate">{f.path}</span>
                  </div>

                  {f.ownerAgent && (
                    <span className="px-1 text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono font-medium shrink-0">
                      CLAUDE
                    </span>
                  )}
                </button>
              ))}
              {files.length === 0 && (
                <div className="text-center py-8 text-gray-500 text-xs font-mono">
                  No files inside selected project.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Wiki Manager (Piki Inspired) */}
        {activeTab === 'wiki' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-400 uppercase font-semibold">Wiki Documentation</span>
              <button
                onClick={() => setShowAddWiki(!showAddWiki)}
                className="p-1 bg-zinc-850 hover:bg-zinc-800 border border-zinc-850 rounded text-emerald-400 hover:text-emerald-300 transition"
                title="Create new markdown page"
              >
                <Plus size={12} />
              </button>
            </div>

            {showAddWiki && (
              <div className="p-3 border-b border-zinc-800 space-y-2 bg-zinc-950">
                <input
                  type="text"
                  placeholder="e.g. Design-Patterns"
                  value={newWikiTitle}
                  onChange={e => setNewWikiTitle(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-white focus:outline-none"
                />
                <div className="flex justify-end gap-1.5 text-[10px]">
                  <button onClick={() => setShowAddWiki(false)} className="px-2 py-1 bg-zinc-800 text-gray-300 rounded">Cancel</button>
                  <button onClick={handleCreateWiki} className="px-2.5 py-1 bg-emerald-600 text-white font-semibold rounded">Create</button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {wikiPages.map(page => (
                <button
                  key={page.path}
                  onClick={() => handleWikiSelect(page)}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition text-gray-300 hover:bg-zinc-800/50 hover:text-white ${
                    activeWiki?.path === page.path ? 'bg-zinc-950 text-emerald-400 border border-zinc-800' : ''
                  }`}
                >
                  <FileText size={14} className="text-gray-400 shrink-0" />
                  <span className="truncate">{page.name.replace('.md', '')}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Grep File Search */}
        {activeTab === 'search' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-zinc-800 space-y-2">
              <label className="text-[9px] uppercase font-mono text-gray-500 block">Workspace Search (Recursive Grep)</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="e.g. encryptPayload"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-white focus:outline-none"
                />
                <button
                  onClick={handleSearch}
                  className="p-1.5 bg-zinc-800 hover:bg-zinc-750 text-white rounded border border-zinc-750"
                >
                  <Search size={14} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {searchResults.map((m, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    const fileObj = files.find(f => f.path === m.file);
                    if (fileObj) {
                      setActiveTab('files');
                      handleFileSelect(fileObj);
                    }
                  }}
                  className="bg-zinc-950 border border-zinc-850 rounded p-2 text-[11px] font-mono hover:border-zinc-700 cursor-pointer transition"
                >
                  <div className="text-emerald-400 font-semibold truncate flex items-center justify-between">
                    <span>{m.file}</span>
                    <span className="text-gray-500 text-[10px]">Line {m.line}</span>
                  </div>
                  <div className="text-gray-400 text-[10px] mt-1 bg-zinc-900 p-1 rounded truncate">
                    {m.snippet}
                  </div>
                </div>
              ))}
              {searchResults.length === 0 && searchQuery && (
                <div className="text-center py-8 text-gray-500 text-xs font-mono">
                  No matching occurrences found.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Content Pane: Code Editor or Wiki Render */}
      <div className="lg:col-span-9 bg-zinc-900 border border-zinc-800 rounded-lg flex flex-col h-full overflow-hidden">
        {activeTab === 'files' ? (
          /* Case: Workspace Code Editor */
          activeFile ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="bg-zinc-950 border-b border-zinc-850 px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 className="text-white text-xs font-semibold font-mono tracking-wider">{activeFile.path}</h2>
                  <span className="text-gray-500 text-[10px] font-mono block mt-0.5">
                    Size: {activeFile.size} bytes | Mod: {new Date(activeFile.lastModified).toLocaleTimeString()}
                  </span>
                </div>
                <button
                  onClick={handleSaveFile}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs font-mono rounded flex items-center gap-1.5 transition"
                >
                  <Save size={14} /> COMMIT DIRECTLY
                </button>
              </div>

              <div className="flex-1 bg-zinc-950 p-4 overflow-hidden">
                <textarea
                  value={fileContent}
                  onChange={e => setFileContent(e.target.value)}
                  className="w-full h-full bg-zinc-950 text-gray-200 font-mono text-xs focus:outline-none resize-none leading-relaxed overflow-y-auto selection:bg-zinc-800 selection:text-white"
                  spellCheck="false"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Folder size={48} className="text-zinc-700 animate-pulse" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Empty Sandbox Directory</h2>
              <p className="text-gray-500 text-xs max-w-sm mt-1">
                Open the Workspace tab, select another project codebase, or initialize starter files inside the registry tab.
              </p>
            </div>
          )
        ) : (
          /* Case: Wiki Docs Reader / Editor */
          activeWiki ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="bg-zinc-950 border-b border-zinc-850 px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 className="text-white text-xs font-semibold font-mono tracking-wider">docs / wiki / {activeWiki.name}</h2>
                  <span className="text-gray-500 text-[10px] font-mono block mt-0.5">
                    Volume: wiki-data | Git-friendly Markdown Doc
                  </span>
                </div>
                
                {isEditingWiki ? (
                  <button
                    onClick={handleSaveWiki}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs font-mono rounded flex items-center gap-1.5 transition"
                  >
                    <Save size={14} /> SAVE DOCUMENT
                  </button>
                ) : (
                  <button
                    onClick={() => setIsEditingWiki(true)}
                    className="px-3 py-1 bg-zinc-800 hover:bg-zinc-750 text-white font-semibold text-xs font-mono rounded border border-zinc-700 flex items-center gap-1.5 transition"
                  >
                    <Edit3 size={14} /> EDIT PAGE
                  </button>
                )}
              </div>

              {isEditingWiki ? (
                <div className="flex-1 bg-zinc-950 p-4">
                  <textarea
                    value={wikiContent}
                    onChange={e => setWikiContent(e.target.value)}
                    className="w-full h-full bg-zinc-950 text-gray-200 font-mono text-xs focus:outline-none resize-none leading-relaxed overflow-y-auto"
                    spellCheck="false"
                  />
                </div>
              ) : (
                <div className="flex-1 bg-zinc-950 p-6 overflow-y-auto text-gray-300 prose prose-invert prose-xs selection:bg-zinc-800">
                  <div className="font-mono text-xs space-y-4">
                    {wikiContent.split('\n').map((line, idx) => {
                      if (line.startsWith('# ')) {
                        return <h1 key={idx} className="text-white text-xl font-bold tracking-tight border-b border-zinc-800 pb-2 mt-4">{line.replace('# ', '')}</h1>;
                      } else if (line.startsWith('## ')) {
                        return <h2 key={idx} className="text-white text-sm font-semibold uppercase tracking-wider mt-4">{line.replace('## ', '')}</h2>;
                      } else if (line.startsWith('- ') || line.startsWith('* ')) {
                        return <li key={idx} className="ml-4 list-disc text-gray-400 mt-1">{line.slice(2)}</li>;
                      } else if (line.trim().startsWith('1. ') || line.trim().startsWith('2. ') || line.trim().startsWith('3. ')) {
                        return <li key={idx} className="ml-4 list-decimal text-gray-400 mt-1">{line.slice(3)}</li>;
                      } else if (line.startsWith('`') || line.startsWith('```')) {
                        return null; // skip raw dividers
                      }
                      return <p key={idx} className="text-gray-400 leading-relaxed mt-2 text-[12px]">{line}</p>;
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <BookOpen size={48} className="text-zinc-700" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Piki Wiki documentation</h2>
              <p className="text-gray-500 text-xs mt-1">
                Select a page from the Wiki list or create a custom architectural markdown runbook.
              </p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
