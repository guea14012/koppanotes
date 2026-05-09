import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import CharacterCount from '@tiptap/extension-character-count'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Minus, Square, X, Plus, Search, Trash2, Tag, Star, Hash,
  Bold, Italic, Strikethrough, Code, List, ListOrdered, CheckSquare,
  Quote, Minus as Hr, BookOpen, ChevronRight, Clock, Archive,
} from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import { v4 as uuidv4 } from 'uuid'

declare global { interface Window { api?: any } }

interface Note {
  id: string; title: string; content: string; notebook: string;
  tags: string[]; starred: boolean; archived: boolean;
  createdAt: number; updatedAt: number; wordCount: number;
}
interface Notebook { id: string; name: string; color: string; icon: string }

const DEFAULT_NOTEBOOKS: Notebook[] = [
  { id: 'personal', name: 'Personal',  color: '#ff66aa', icon: '📒' },
  { id: 'work',     name: 'Work',      color: '#0066ff', icon: '💼' },
  { id: 'research', name: 'Research',  color: '#8b2fff', icon: '🔬' },
  { id: 'ideas',    name: 'Ideas',     color: '#ff8800', icon: '💡' },
]

const DEMO_NOTES: Note[] = [
  { id: '1', title: 'Getting Started with KOPPANOTES', notebook: 'personal', tags: ['intro', 'guide'], starred: true, archived: false, createdAt: Date.now(), updatedAt: Date.now(), wordCount: 42, content: '<h2>Welcome to KOPPANOTES</h2><p>Your intelligent notes app. Write in rich text, organize with notebooks and tags, search everything instantly.</p><p>Features:</p><ul><li>Rich text editor (TipTap)</li><li>Notebooks and tags</li><li>Full-text search</li><li>Star important notes</li></ul>' },
  { id: '2', title: 'Project Meeting Notes — May 2026', notebook: 'work', tags: ['meeting', 'q2'], starred: false, archived: false, createdAt: Date.now() - 86400000, updatedAt: Date.now() - 86400000, wordCount: 128, content: '<h2>Meeting Notes</h2><p>Attendees: Alex, Jordan, Sam, Chris</p><h3>Agenda</h3><ul><li>Q2 review</li><li>Product roadmap</li><li>Budget planning</li></ul><h3>Action Items</h3><ul data-type="taskList"><li data-type="taskItem" data-checked="false">Finalize Q2 report by Friday</li><li data-type="taskItem" data-checked="true">Send meeting summary</li></ul>' },
  { id: '3', title: 'Research: Electron Performance', notebook: 'research', tags: ['electron', 'perf'], starred: false, archived: false, createdAt: Date.now() - 172800000, updatedAt: Date.now() - 172800000, wordCount: 89, content: '<h2>Electron Performance Research</h2><p>Key findings from profiling KOPPATEAM apps:</p><blockquote>GPU acceleration significantly reduces render time for canvas operations.</blockquote><p>Optimization strategies:</p><ol><li>Use <code>will-change: transform</code> for animated elements</li><li>Debounce expensive IPC calls</li><li>Lazy-load heavy components</li></ol>' },
  { id: '4', title: 'App Ideas Brainstorm', notebook: 'ideas', tags: ['brainstorm'], starred: true, archived: false, createdAt: Date.now() - 259200000, updatedAt: Date.now() - 259200000, wordCount: 55, content: '<h2>New App Ideas 🚀</h2><ul><li>KOPPACAL — Calendar & scheduling</li><li>KOPPATRACK — Time tracking</li><li>KOPPAVAULT — Password manager</li><li>KOPPAFLOW — Workflow automation</li></ul>' },
]

function TitleBar() {
  return (
    <div className="flex items-center h-9 px-3 border-b border-k-border shrink-0 select-none" style={{ background:'rgba(7,7,15,.98)', WebkitAppRegion:'drag' } as React.CSSProperties}>
      <div style={{ WebkitAppRegion:'no-drag' } as React.CSSProperties} className="flex items-center gap-2">
        <span className="text-sm font-bold font-display" style={{ color:'#ff66aa' }}>KOPPANOTES</span>
      </div>
      <div className="flex-1"/>
      <div className="flex" style={{ WebkitAppRegion:'no-drag' } as React.CSSProperties}>
        <button onClick={() => window.api?.win.minimize()} className="w-9 h-9 flex items-center justify-center text-k-dim hover:text-k-text hover:bg-k-hover"><Minus size={12}/></button>
        <button onClick={() => window.api?.win.maximize()} className="w-9 h-9 flex items-center justify-center text-k-dim hover:text-k-text hover:bg-k-hover"><Square size={11}/></button>
        <button onClick={() => window.api?.win.close()} className="w-9 h-9 flex items-center justify-center text-k-dim hover:text-white hover:bg-red-600"><X size={12}/></button>
      </div>
    </div>
  )
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>(DEMO_NOTES)
  const [notebooks] = useState<Notebook[]>(DEFAULT_NOTEBOOKS)
  const [activeNote, setActiveNote] = useState<Note | null>(DEMO_NOTES[0])
  const [activeNotebook, setActiveNotebook] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'all'|'starred'|'archived'>('all')

  const editor = useEditor({
    extensions: [
      StarterKit, Underline,
      Highlight.configure({ multicolor: true }),
      TaskList, TaskItem.configure({ nested: true }),
      CharacterCount,
      Placeholder.configure({ placeholder: 'Write your note...' }),
    ],
    content: activeNote?.content ?? '',
    onUpdate({ editor }) {
      if (!activeNote) return
      const text = editor.getText()
      const words = text.trim() ? text.trim().split(/\s+/).length : 0
      setNotes(ns => ns.map(n => n.id === activeNote.id
        ? { ...n, content: editor.getHTML(), updatedAt: Date.now(), wordCount: words }
        : n
      ))
      setActiveNote(n => n ? { ...n, content: editor.getHTML(), wordCount: words } : n)
    },
  })

  useEffect(() => {
    if (editor && activeNote) {
      if (editor.getHTML() !== activeNote.content) {
        editor.commands.setContent(activeNote.content || '<p></p>', false)
      }
    }
  }, [activeNote?.id])

  const createNote = () => {
    const note: Note = {
      id: uuidv4(), title: 'Untitled Note',
      content: '<p></p>', notebook: activeNotebook ?? 'personal',
      tags: [], starred: false, archived: false,
      createdAt: Date.now(), updatedAt: Date.now(), wordCount: 0,
    }
    setNotes(ns => [note, ...ns])
    setActiveNote(note)
  }

  const deleteNote = (id: string) => {
    setNotes(ns => ns.filter(n => n.id !== id))
    if (activeNote?.id === id) setActiveNote(notes.find(n => n.id !== id) ?? null)
    toast.success('Note deleted')
  }

  const toggleStar = (id: string) => setNotes(ns => ns.map(n => n.id === id ? { ...n, starred: !n.starred } : n))

  const filteredNotes = notes.filter(n => {
    if (n.archived && view !== 'archived') return false
    if (view === 'starred' && !n.starred) return false
    if (view === 'archived' && !n.archived) return false
    if (activeNotebook && n.notebook !== activeNotebook) return false
    if (search && !n.title.toLowerCase().includes(search.toLowerCase()) && !n.content.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const nb = notebooks.find(nb => nb.id === activeNote?.notebook)

  return (
    <div className="flex flex-col h-screen bg-k-bg text-k-text">
      <TitleBar/>
      <div className="flex flex-1 overflow-hidden">

        {/* Left sidebar — notebooks */}
        <div className="w-48 shrink-0 border-r border-k-border flex flex-col bg-k-surface">
          <div className="p-3">
            <button onClick={createNote} className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-medium transition-colors" style={{ background:'rgba(255,102,170,.15)', color:'#ff66aa', border:'1px solid rgba(255,102,170,.35)' }}>
              <Plus size={12}/> New Note
            </button>
          </div>

          <div className="px-2 space-y-0.5">
            {[
              { id:'all',      label:'All Notes', icon:BookOpen,  count: notes.filter(n=>!n.archived).length },
              { id:'starred',  label:'Starred',   icon:Star,      count: notes.filter(n=>n.starred && !n.archived).length },
              { id:'archived', label:'Archive',   icon:Archive,   count: notes.filter(n=>n.archived).length },
            ].map(v => (
              <button key={v.id} onClick={() => { setView(v.id as any); setActiveNotebook(null) }}
                className={clsx('flex items-center gap-2 w-full px-2 py-1.5 rounded text-xs transition-colors', view === v.id && !activeNotebook ? 'text-[#ff66aa] bg-k-hover' : 'text-k-muted hover:text-k-text hover:bg-k-hover')}
              >
                <v.icon size={13}/>{v.label}
                <span className="ml-auto text-k-dim">{v.count}</span>
              </button>
            ))}
          </div>

          <div className="px-3 mt-4 mb-2 text-k-dim text-xs font-medium tracking-wider uppercase">Notebooks</div>
          <div className="px-2 space-y-0.5 flex-1 overflow-y-auto">
            {notebooks.map(nb => (
              <button key={nb.id} onClick={() => { setActiveNotebook(nb.id); setView('all') }}
                className={clsx('flex items-center gap-2 w-full px-2 py-1.5 rounded text-xs transition-colors', activeNotebook === nb.id ? 'bg-k-hover' : 'text-k-muted hover:text-k-text hover:bg-k-hover')}
                style={activeNotebook === nb.id ? { color: nb.color } : {}}
              >
                <span>{nb.icon}</span>
                <span className="flex-1 text-left">{nb.name}</span>
                <span className="text-k-dim">{notes.filter(n => n.notebook === nb.id && !n.archived).length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Middle — note list */}
        <div className="w-60 shrink-0 border-r border-k-border flex flex-col bg-k-card">
          <div className="p-2 border-b border-k-border">
            <div className="flex items-center gap-1.5 bg-k-surface border border-k-border rounded-lg px-2 h-7 focus-within:border-[#ff66aa]/50 transition-colors">
              <Search size={11} className="text-k-dim shrink-0"/>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes..." className="flex-1 bg-transparent text-xs text-k-text placeholder-k-dim outline-none"/>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredNotes.length === 0 && (
              <div className="p-4 text-center text-k-dim text-xs">No notes found</div>
            )}
            {filteredNotes.map(note => {
              const nb = notebooks.find(nb => nb.id === note.notebook)
              return (
                <div key={note.id} onClick={() => setActiveNote(note)}
                  className={clsx('flex flex-col gap-1 px-3 py-2.5 cursor-pointer border-b border-k-border/50 transition-colors group', activeNote?.id === note.id ? 'bg-k-hover' : 'hover:bg-k-hover/50')}
                >
                  <div className="flex items-start gap-1">
                    <span className="flex-1 text-xs font-medium text-k-text truncate leading-relaxed">{note.title}</span>
                    {note.starred && <Star size={10} className="text-[#ff66aa] shrink-0 mt-0.5" fill="#ff66aa"/>}
                  </div>
                  <div className="text-k-dim text-xs truncate leading-relaxed">
                    {note.content.replace(/<[^>]+>/g, ' ').slice(0, 60)}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs" style={{ color: nb?.color ?? '#6b7ab5' }}>{nb?.icon} {nb?.name}</span>
                    <span className="text-k-dim text-xs ml-auto">
                      {new Date(note.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right — editor */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeNote ? (
            <>
              {/* Editor toolbar */}
              <div className="flex items-center gap-0.5 px-3 h-10 border-b border-k-border bg-k-surface shrink-0 flex-wrap">
                {[
                  { icon:Bold,         fn: () => editor?.chain().focus().toggleBold().run(),        active: editor?.isActive('bold') },
                  { icon:Italic,       fn: () => editor?.chain().focus().toggleItalic().run(),      active: editor?.isActive('italic') },
                  { icon:Strikethrough,fn: () => editor?.chain().focus().toggleStrike().run(),      active: editor?.isActive('strike') },
                  { icon:Code,         fn: () => editor?.chain().focus().toggleCode().run(),        active: editor?.isActive('code') },
                ].map(({ icon: Icon, fn, active }, i) => (
                  <button key={i} onClick={fn} className={clsx('w-7 h-7 rounded flex items-center justify-center transition-colors', active ? 'text-[#ff66aa] bg-k-hover' : 'text-k-muted hover:text-k-text hover:bg-k-hover')}>
                    <Icon size={13}/>
                  </button>
                ))}
                <div className="w-px h-5 bg-k-border mx-1"/>
                {[
                  { icon:List,         fn: () => editor?.chain().focus().toggleBulletList().run(),  active: editor?.isActive('bulletList') },
                  { icon:ListOrdered,  fn: () => editor?.chain().focus().toggleOrderedList().run(), active: editor?.isActive('orderedList') },
                  { icon:CheckSquare,  fn: () => editor?.chain().focus().toggleTaskList().run(),    active: editor?.isActive('taskList') },
                  { icon:Quote,        fn: () => editor?.chain().focus().toggleBlockquote().run(),  active: editor?.isActive('blockquote') },
                ].map(({ icon: Icon, fn, active }, i) => (
                  <button key={i} onClick={fn} className={clsx('w-7 h-7 rounded flex items-center justify-center transition-colors', active ? 'text-[#ff66aa] bg-k-hover' : 'text-k-muted hover:text-k-text hover:bg-k-hover')}>
                    <Icon size={13}/>
                  </button>
                ))}
                <div className="flex-1"/>
                <button onClick={() => toggleStar(activeNote.id)} className={clsx('w-7 h-7 rounded flex items-center justify-center transition-colors', activeNote.starred ? 'text-[#ff66aa]' : 'text-k-muted hover:text-[#ff66aa]')}>
                  <Star size={13} fill={activeNote.starred ? '#ff66aa' : 'none'}/>
                </button>
                <button onClick={() => deleteNote(activeNote.id)} className="w-7 h-7 rounded flex items-center justify-center text-k-muted hover:text-red-400 transition-colors">
                  <Trash2 size={13}/>
                </button>
              </div>

              {/* Title */}
              <div className="px-8 pt-6 pb-2 border-b border-k-border/50">
                <input
                  value={activeNote.title}
                  onChange={e => {
                    const title = e.target.value
                    setNotes(ns => ns.map(n => n.id === activeNote.id ? { ...n, title } : n))
                    setActiveNote(n => n ? { ...n, title } : n)
                  }}
                  className="w-full text-xl font-bold font-display bg-transparent text-k-text outline-none placeholder-k-dim"
                  placeholder="Note title..."
                />
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs" style={{ color: nb?.color ?? '#6b7ab5' }}>{nb?.icon} {nb?.name}</span>
                  <span className="text-k-dim text-xs flex items-center gap-1"><Clock size={10}/> {new Date(activeNote.updatedAt).toLocaleString()}</span>
                  {activeNote.tags.map(tag => (
                    <span key={tag} className="text-xs text-k-muted flex items-center gap-0.5"><Hash size={9}/>{tag}</span>
                  ))}
                </div>
              </div>

              {/* TipTap content */}
              <div className="flex-1 overflow-y-auto px-8 py-4 notes-editor">
                <EditorContent editor={editor}/>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-k-dim flex-col gap-3">
              <BookOpen size={40} className="opacity-30"/>
              <p className="text-sm">Select a note or create a new one</p>
              <button onClick={createNote} className="px-4 py-2 rounded-lg text-sm" style={{ background:'rgba(255,102,170,.15)', color:'#ff66aa', border:'1px solid rgba(255,102,170,.35)' }}>
                <Plus size={13} className="inline mr-1"/> New Note
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between h-6 px-4 text-xs font-mono text-k-dim border-t border-k-border shrink-0 bg-k-surface">
        <span style={{ color:'#ff66aa' }}>● KOPPANOTES</span>
        <div className="flex items-center gap-4">
          {activeNote && <>
            <span>{activeNote.wordCount} words</span>
            <span>{notes.filter(n => !n.archived).length} notes</span>
          </>}
        </div>
      </div>
    </div>
  )
}
