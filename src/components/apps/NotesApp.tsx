import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Pin, Plus, Search, Square, Trash2 } from 'lucide-react';
import { useVelo } from '../../kernel/VeloContext';
import { NoteItem } from '../../types/velo';

export const NotesApp: React.FC<{ launchArgs?: Record<string, string> }> = ({ launchArgs }) => {
  const { settings, notes, saveNote, deleteNote, notify } = useVelo();

  const [selectedId, setSelectedId] = useState<string | null>(launchArgs?.noteId || notes[0]?.id || null);
  const [filter, setFilter] = useState('');
  const [newTaskText, setNewTaskText] = useState('');

  useEffect(() => {
    if (launchArgs?.noteId) setSelectedId(launchArgs.noteId);
  }, [launchArgs?.noteId]);

  useEffect(() => {
    if (!selectedId && notes.length > 0) {
      setSelectedId(notes[0].id);
    }
  }, [notes, selectedId]);

  const filteredNotes = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [filter, notes]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) || null,
    [notes, selectedId]
  );

  const handleCreateNote = async () => {
    const item: NoteItem = {
      id: `note-${Date.now().toString(36)}`,
      title: 'Untitled Note',
      body: '',
      pinned: false,
      tasks: [],
      updatedAt: Date.now(),
    };
    await saveNote(item);
    setSelectedId(item.id);
    notify('Created new note');
  };

  const handleUpdate = (patch: Partial<NoteItem>) => {
    if (!activeNote) return;
    saveNote({ ...activeNote, ...patch });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !newTaskText.trim()) return;
    handleUpdate({
      tasks: [
        ...activeNote.tasks,
        { id: `task-${Date.now().toString(36)}`, text: newTaskText.trim(), done: false },
      ],
    });
    setNewTaskText('');
  };

  const doneCount = activeNote?.tasks.filter((t) => t.done).length ?? 0;

  return (
    <div className="flex h-full bg-transparent text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r border-slate-200/80 dark:border-[#2C323E] bg-black/[0.03] dark:bg-black/25 flex flex-col">
        <div className="p-2 border-b border-slate-200 dark:border-[#2C323E] flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-1.5 px-2 py-1 rounded border border-slate-300 dark:border-[#2C323E] bg-white dark:bg-[#181B20]">
            <Search className="w-3 h-3 text-slate-400 shrink-0" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter notes..."
              className="w-full text-xs bg-transparent outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleCreateNote}
            title="New note"
            className="w-7 h-7 rounded flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: settings.accentColor }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {filteredNotes.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">No notes found</div>
          ) : (
            filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedId(n.id)}
                className={`w-full text-left p-2 rounded transition-colors ${
                  n.id === activeNote?.id
                    ? 'bg-slate-200 dark:bg-[#232833]'
                    : 'hover:bg-slate-200/60 dark:hover:bg-[#1E222A]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium truncate">{n.title || 'Untitled Note'}</span>
                  {n.pinned && <Pin className="w-3 h-3 shrink-0" style={{ color: settings.accentColor }} />}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {n.tasks.length > 0
                    ? `${n.tasks.filter((t) => t.done).length}/${n.tasks.length} tasks · ${n.body || 'Checklist'}`
                    : n.body || 'Empty note'}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Note Editor */}
      <div className="flex-1 min-w-0 flex flex-col">
        {activeNote ? (
          <>
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#2C323E] flex items-center justify-between gap-2">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => handleUpdate({ title: e.target.value })}
                placeholder="Note title..."
                className="flex-1 min-w-0 font-display text-sm font-semibold bg-transparent outline-none"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUpdate({ pinned: !activeNote.pinned })}
                  title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                  className={`p-1.5 rounded border border-slate-200 dark:border-[#2C323E] ${
                    activeNote.pinned ? 'text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232833]'
                  }`}
                  style={activeNote.pinned ? { backgroundColor: settings.accentColor } : undefined}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteNote(activeNote.id);
                    setSelectedId(null);
                  }}
                  title="Delete note"
                  className="p-1.5 rounded border border-slate-200 dark:border-[#2C323E] text-slate-500 hover:bg-red-600 hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <textarea
                value={activeNote.body}
                onChange={(e) => handleUpdate({ body: e.target.value })}
                placeholder="Write offline scratchpad notes..."
                rows={7}
                className="w-full bg-transparent text-xs leading-relaxed outline-none resize-none"
              />

              {/* Checklist Tasks */}
              <div className="pt-3 border-t border-slate-200 dark:border-[#2C323E]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold">Checklist Tasks</span>
                  {activeNote.tasks.length > 0 && (
                    <span className="text-[11px] font-mono-velo text-slate-500">
                      {doneCount}/{activeNote.tasks.length} completed
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 mb-2.5">
                  {activeNote.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-50 dark:bg-[#14171C] border border-slate-200 dark:border-[#2C323E]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate({
                            tasks: activeNote.tasks.map((t) =>
                              t.id === task.id ? { ...t, done: !t.done } : t
                            ),
                          })
                        }
                        className="flex items-center gap-2 text-left flex-1 min-w-0"
                      >
                        {task.done ? (
                          <CheckSquare className="w-3.5 h-3.5 shrink-0" style={{ color: settings.accentColor }} />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className={`text-xs truncate ${task.done ? 'line-through text-slate-400' : ''}`}>
                          {task.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate({
                            tasks: activeNote.tasks.filter((t) => t.id !== task.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-500 p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddTask} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    placeholder="Add a task..."
                    className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-[#2C323E] bg-transparent outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded text-xs font-medium text-white whitespace-nowrap"
                    style={{ backgroundColor: settings.accentColor }}
                  >
                    Add Task
                  </button>
                </form>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500">
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">No note selected</div>
            <button
              type="button"
              onClick={handleCreateNote}
              className="mt-3 px-3 py-1.5 rounded text-xs font-medium text-white"
              style={{ backgroundColor: settings.accentColor }}
            >
              Create First Note
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
