import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Download,
  File,
  FilePlus,
  Folder,
  FolderPlus,
  Pencil,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useVelo } from '../../kernel/VeloContext';
import { VfsNode } from '../../types/velo';
import { MarkdownPreview } from './MarkdownPreview';

export const FilesEditorApp: React.FC<{ launchArgs?: Record<string, string> }> = ({ launchArgs }) => {
  const {
    settings,
    vfsNodes,
    getPath,
    createFile,
    createDir,
    saveFileContent,
    renameVfsNode,
    deleteVfsNode,
    notify,
  } = useVelo();

  const homeNode = useMemo(
    () => vfsNodes.find((n) => getPath(n.id) === '/home/velo') || vfsNodes.find((n) => n.parentId === null),
    [getPath, vfsNodes]
  );

  const [currentDirId, setCurrentDirId] = useState<string>('dir-velo');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(launchArgs?.fileId || 'file-readme');
  const [draft, setDraft] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [viewMode, setViewMode] = useState<'edit' | 'split' | 'preview'>('split');
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [creatingKind, setCreatingKind] = useState<'file' | 'dir' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Sync external launchArgs.fileId (e.g., from Terminal or Quick Search)
  useEffect(() => {
    if (launchArgs?.fileId) {
      const target = vfsNodes.find((n) => n.id === launchArgs.fileId);
      if (target) {
        if (target.type === 'file') {
          setSelectedFileId(target.id);
          if (target.parentId) setCurrentDirId(target.parentId);
        } else {
          setCurrentDirId(target.id);
        }
      }
    }
  }, [launchArgs?.fileId, vfsNodes]);

  const activeDir = useMemo(
    () => vfsNodes.find((n) => n.id === currentDirId) || homeNode || null,
    [currentDirId, homeNode, vfsNodes]
  );

  const children = useMemo(() => {
    if (!activeDir) return [];
    return vfsNodes
      .filter((n) => n.parentId === activeDir.id)
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
  }, [activeDir, vfsNodes]);

  const selectedFile = useMemo(
    () => vfsNodes.find((n) => n.id === selectedFileId && n.type === 'file') || null,
    [selectedFileId, vfsNodes]
  );

  useEffect(() => {
    if (selectedFile) {
      setDraft(selectedFile.content ?? '');
      setDirty(false);
    } else {
      setDraft('');
      setDirty(false);
    }
  }, [selectedFile]);

  const isMarkdown = selectedFile?.name.toLowerCase().endsWith('.md') ?? false;

  const handleSave = async () => {
    if (!selectedFile) return;
    await saveFileContent(selectedFile.id, draft);
    setDirty(false);
    notify(`Saved ${selectedFile.name}`);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemName.trim();
    if (!trimmed || !activeDir) return;
    if (creatingKind === 'file') {
      const mime = trimmed.endsWith('.md') ? 'text/markdown' : trimmed.endsWith('.js') ? 'application/javascript' : 'text/plain';
      const created = await createFile(activeDir.id, trimmed, '', mime);
      setSelectedFileId(created.id);
    } else if (creatingKind === 'dir') {
      await createDir(activeDir.id, trimmed);
    }
    setCreatingKind(null);
    setNewItemName('');
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingId || !renameText.trim()) return;
    await renameVfsNode(renamingId, renameText.trim());
    setRenamingId(null);
    setRenameText('');
  };

  const handleLocalUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeDir) return;
    const text = await file.text();
    const created = await createFile(activeDir.id, file.name, text, file.type || 'text/plain');
    setSelectedFileId(created.id);
    notify(`Imported ${file.name} into VELO`);
    e.target.value = '';
  };

  const handleDownloadFile = () => {
    if (!selectedFile) return;
    const blob = new Blob([draft], { type: selectedFile.mimeType || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const lineCount = useMemo(() => Math.max(1, draft.split('\n').length), [draft]);
  const currentPath = activeDir ? getPath(activeDir.id) : '/';

  return (
    <div className="flex h-full bg-transparent text-slate-900 dark:text-slate-100">
      {/* Left File Browser Sidebar */}
      <aside className="w-56 sm:w-64 shrink-0 border-r border-slate-200/80 dark:border-[#2C323E] flex flex-col bg-black/[0.03] dark:bg-black/25">
        {/* Toolbar */}
        <div className="p-2 border-b border-slate-200 dark:border-[#2C323E] flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              disabled={!activeDir?.parentId}
              onClick={() => activeDir?.parentId && setCurrentDirId(activeDir.parentId)}
              title="Parent directory"
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-[#232833] disabled:opacity-35"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-velo text-[11px] truncate text-slate-600 dark:text-slate-300" title={currentPath}>
              {currentPath}
            </span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCreatingKind('file');
                setNewItemName('');
              }}
              title="New file"
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-[#232833]"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingKind('dir');
                setNewItemName('');
              }}
              title="New folder"
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-[#232833]"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              title="Import local file"
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-[#232833]"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input ref={uploadInputRef} type="file" onChange={handleLocalUpload} className="hidden" />
          </div>
        </div>

        {/* Inline New File/Folder Form */}
        {creatingKind && (
          <form onSubmit={handleCreateSubmit} className="p-2 border-b border-slate-200 dark:border-[#2C323E] flex gap-1">
            <input
              autoFocus
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder={creatingKind === 'file' ? 'notes.md' : 'folder-name'}
              className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 dark:border-[#2C323E] bg-white dark:bg-[#181B20] outline-none"
            />
            <button
              type="submit"
              className="px-2 py-1 rounded text-xs font-medium text-white shrink-0"
              style={{ backgroundColor: settings.accentColor }}
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setCreatingKind(null)}
              className="px-1.5 py-1 rounded text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-[#232833]"
            >
              Esc
            </button>
          </form>
        )}

        {/* Directory List */}
        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {children.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">Empty folder</div>
          ) : (
            children.map((node: VfsNode) => {
              const isSelected = node.id === selectedFileId;
              const isRenaming = renamingId === node.id;
              return (
                <div
                  key={node.id}
                  className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded text-xs cursor-pointer ${
                    isSelected
                      ? 'bg-slate-200 dark:bg-[#232833] font-medium'
                      : 'hover:bg-slate-200/60 dark:hover:bg-[#1E222A]'
                  }`}
                  onClick={() => {
                    if (isRenaming) return;
                    if (node.type === 'dir') {
                      setCurrentDirId(node.id);
                    } else {
                      setSelectedFileId(node.id);
                    }
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {node.type === 'dir' ? (
                      <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: settings.accentColor }} />
                    ) : (
                      <File className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    {isRenaming ? (
                      <form onSubmit={handleRenameSubmit} className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onBlur={() => setRenamingId(null)}
                          className="w-full px-1 py-0.5 text-xs rounded border border-blue-500 bg-white dark:bg-[#181B20] outline-none"
                        />
                      </form>
                    ) : (
                      <span className="truncate">{node.name}</span>
                    )}
                  </div>

                  {!isRenaming && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(node.id);
                          setRenameText(node.name);
                        }}
                        title="Rename"
                        className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#2C323E]"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {confirmDeleteId === node.id ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteVfsNode(node.id);
                            if (selectedFileId === node.id) setSelectedFileId(null);
                            setConfirmDeleteId(null);
                          }}
                          title="Confirm delete"
                          className="p-1 rounded bg-red-600 text-white"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(node.id);
                            setTimeout(() => setConfirmDeleteId((c) => (c === node.id ? null : c)), 2500);
                          }}
                          title="Delete"
                          className="p-1 rounded hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Code / Markdown Editor Pane */}
      <div className="flex-1 min-w-0 flex flex-col">
        {selectedFile ? (
          <>
            <div className="px-3 py-2 border-b border-slate-200 dark:border-[#2C323E] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-velo text-xs font-semibold truncate">{selectedFile.name}</span>
                <span className="text-[11px] text-slate-400 font-mono-velo shrink-0">
                  {new TextEncoder().encode(draft).length} B
                </span>
                {dirty && <span className="text-[11px] text-amber-500 font-medium shrink-0">Unsaved</span>}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isMarkdown && (
                  <div className="flex items-center p-0.5 rounded bg-slate-100 dark:bg-[#14171C] border border-slate-200 dark:border-[#2C323E] text-[11px]">
                    {(['edit', 'split', 'preview'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setViewMode(m)}
                        className={`px-2 py-0.5 rounded capitalize whitespace-nowrap ${
                          viewMode === m
                            ? 'bg-white dark:bg-[#232833] text-slate-900 dark:text-white font-medium'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowLineNumbers((v) => !v)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C323E] text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#232833] whitespace-nowrap"
                >
                  {showLineNumbers ? 'Hide #' : 'Show #'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadFile}
                  title="Download file to Chromebook"
                  className="p-1.5 rounded border border-slate-200 dark:border-[#2C323E] hover:bg-slate-100 dark:hover:bg-[#232833]"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="px-2.5 py-1 rounded text-xs font-medium text-white flex items-center gap-1 whitespace-nowrap"
                  style={{ backgroundColor: settings.accentColor }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex overflow-hidden">
              {(!isMarkdown || viewMode !== 'preview') && (
                <div className="flex-1 min-w-0 flex overflow-hidden">
                  {showLineNumbers && (
                    <div className="w-10 py-3 pr-2 text-right font-mono-velo text-[11px] leading-5 text-slate-400 bg-slate-50 dark:bg-[#14171C] border-r border-slate-200 dark:border-[#2C323E] select-none overflow-hidden">
                      {Array.from({ length: lineCount }, (_, idx) => (
                        <div key={idx}>{idx + 1}</div>
                      ))}
                    </div>
                  )}
                  <textarea
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setDirty(true);
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                        e.preventDefault();
                        handleSave();
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        const target = e.currentTarget;
                        const start = target.selectionStart;
                        const end = target.selectionEnd;
                        const nextVal = draft.slice(0, start) + '  ' + draft.slice(end);
                        setDraft(nextVal);
                        setDirty(true);
                        requestAnimationFrame(() => {
                          target.selectionStart = target.selectionEnd = start + 2;
                        });
                      }
                    }}
                    spellCheck={false}
                    className="flex-1 p-3 bg-transparent font-mono-velo text-xs leading-5 outline-none resize-none overflow-auto"
                  />
                </div>
              )}

              {isMarkdown && (viewMode === 'split' || viewMode === 'preview') && (
                <div className={`${viewMode === 'split' ? 'w-1/2 border-l border-slate-200 dark:border-[#2C323E]' : 'flex-1'} min-w-0 overflow-hidden`}>
                  <MarkdownPreview content={draft} />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500">
            <File className="w-8 h-8 mb-2 opacity-40" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">No file selected</div>
            <div className="text-xs mt-1 max-w-xs">
              Select a file from the left sidebar, create a new Markdown or code file, or import a file from your Chromebook.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
