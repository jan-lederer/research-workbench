import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, BookOpen, CheckCheck, ChevronRight, Copy, Folder, Layers3, Menu, MoreHorizontal, Orbit, Plus, Search, ShieldCheck, Sparkles, Trash2, X, type LucideIcon } from 'lucide-react';
import appIcon from '../assets/icon.svg';
import { libraryClient } from './bridge/client';
import { emptySnapshot, newReference, type Collection, type Reference, type Snapshot } from './bridge/types';
import { EmptyState, ErrorMessage } from './components/Shared';
import { ReferenceEditor } from './features/library/ReferenceEditor';
import { ReferenceList } from './features/library/ReferenceList';
import { KnowledgeView } from './features/knowledge/KnowledgeView';
import { TasksView } from './features/tasks/TasksView';
import { InterchangeView } from './features/interchange/InterchangeView';

type View = 'references' | 'knowledge' | 'tasks' | 'interchange';
type Scope = 'all' | 'duplicates' | 'trash';
const views: { id: View; label: string; icon: LucideIcon }[] = [
  { id: 'references', label: 'References', icon: BookOpen },
  { id: 'knowledge', label: 'Knowledge', icon: Layers3 },
  { id: 'tasks', label: 'Tasks', icon: CheckCheck },
  { id: 'interchange', label: 'Import / export', icon: ArrowLeftRight },
];
const titles: Record<View, [string,string]> = {
  references: ['Your library. One orbit.', 'Every source, idea and next step. In one clear workspace.'],
  knowledge: ['Connect the ideas.', 'Capture what matters. Find the threads between your sources.'],
  tasks: ['Move your research forward.', 'Small steps. Clear priorities. Space for the next discovery.'],
  interchange: ['Keep your research moving.', 'Bring your sources in. Take your library with you.'],
};

export default function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [view, setView] = useState<View>('references'); const [scope, setScope] = useState<Scope>('all');
  const [collectionId, setCollectionId] = useState<string | null>(null); const [tag, setTag] = useState<string | null>(null);
  const [search, setSearch] = useState(''); const [items, setItems] = useState<Reference[]>([]);
  const [selected, setSelected] = useState<Reference | null>(null); const [duplicates, setDuplicates] = useState<string[][]>([]);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [connected, setConnected] = useState(false);
  const [collectionDraft, setCollectionDraft] = useState<Collection | null>(null); const [collectionError, setCollectionError] = useState('');
  const [savingCollection, setSavingCollection] = useState(false);
  const dirty = useRef(false);
  const onDirty = useCallback((value: boolean) => { dirty.current = value; }, []);
  const searchRef = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    const [data, groups] = await Promise.all([libraryClient.snapshot(), libraryClient.duplicates()]);
    setSnapshot(data); setDuplicates(groups); setConnected(true); setError('');
    setSelected(previous => {
      if (dirty.current) return previous;
      const latest = data.references.find(reference => reference.id === previous?.id);
      if (previous && latest && previous.revision > latest.revision) return previous;
      return latest || previous || data.references.find(reference => !reference.trashed) || null;
    });
  }, []);
  useEffect(() => {
    if (dirty.current) return;
    setSelected(previous => {
      const latest = snapshot.references.find(reference => reference.id === previous?.id);
      return previous && latest && latest.revision > previous.revision ? latest : previous;
    });
  }, [snapshot]);
  useEffect(() => { void refresh().catch(e => { setError((e as Error).message); setConnected(false); }).finally(() => setLoading(false)); }, [refresh]);
  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setLoading(true);
      void libraryClient.references({ text: search, collectionId, tag, trashed: scope === 'trash' })
        .then(data => { if (!cancelled) setItems(data); })
        .catch(e => { if (!cancelled) setError((e as Error).message); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, search ? 180 : 0);
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [search, collectionId, tag, scope, snapshot]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && view === 'references') { event.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown);
  }, [view]);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload); return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);
  function canLeave() { return !dirty.current || window.confirm('Discard your unsaved edits?'); }
  function navigate(next: View) { if (next === view) { setSidebarOpen(false); return; } if (!canLeave()) return; dirty.current = false; setView(next); setSidebarOpen(false); }
  function changeScope(next: Scope, collection: string | null = null) {
    if (!canLeave()) return; dirty.current = false; setView('references'); setScope(next); setCollectionId(collection); setTag(null); setSelected(null); setSidebarOpen(false);
  }
  function select(item: Reference) {
    const latest = snapshot.references.find(reference => reference.id === item.id && reference.revision > item.revision) || item;
    if (selected?.id === latest.id && selected.revision >= latest.revision || !canLeave()) return;
    dirty.current = false; setSelected(latest);
  }
  function createReference() {
    if (!canLeave()) return; dirty.current = false; setScope('all'); setSelected(newReference(collectionId));
  }
  async function savedReference(item: Reference) { setSelected(item); await refresh(); }
  async function saveCollection(event: React.FormEvent) {
    event.preventDefault(); if (!collectionDraft) return; setSavingCollection(true); setCollectionError('');
    try { await libraryClient.saveCollection(collectionDraft); setCollectionDraft(null); await refresh(); }
    catch(e) { setCollectionError((e as Error).message); } finally { setSavingCollection(false); }
  }
  function depth(collection: Collection) {
    let count = 0; let parent = collection.parentId; const visited = new Set<string>();
    while (parent && !visited.has(parent)) { visited.add(parent); count++; parent = snapshot.collections.find(c => c.id === parent)?.parentId || null; }
    return count;
  }
  function orderedCollections(): Collection[] {
    const children = new Map<string | null, Collection[]>();
    for (const collection of snapshot.collections) {
      children.set(collection.parentId, [...(children.get(collection.parentId) || []), collection]);
    }
    const stack = [...(children.get(null) || [])].reverse();
    const visited = new Set<string>(); const ordered: Collection[] = [];
    while (stack.length) {
      const collection = stack.pop()!;
      if (visited.has(collection.id)) continue;
      visited.add(collection.id); ordered.push(collection);
      stack.push(...[...(children.get(collection.id) || [])].reverse());
    }
    return ordered;
  }
  const activeReferences = snapshot.references.filter(r => !r.trashed);
  const tags = [...new Set(activeReferences.flatMap(r => r.tags))].sort();
  const duplicateIds = new Set(duplicates.flat());
  const visible = scope === 'duplicates' ? items.filter(r => duplicateIds.has(r.id)) : items;
  const scopeLabel = scope === 'trash' ? 'Trash' : scope === 'duplicates' ? 'Duplicate candidates' : snapshot.collections.find(c => c.id === collectionId)?.name || 'All references';

  return <div className={`app-shell ${sidebarOpen ? 'navigation-open' : ''}`}>
    {sidebarOpen && <button className="navigation-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className="sidebar">
      <div className="brand"><img className="brand-symbol" src={appIcon} alt="" /><span>Research<span className="brand-sub">WORKBENCH</span></span><button className="mobile-menu" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={19} /></button></div>
      <div className="library-label"><span className="library-avatar"><Orbit size={18} aria-hidden="true" /></span><span><strong>My research</strong><small>Personal workspace</small></span><span className="local-dot" title="Stored on this device" /></div>
      <nav aria-label="Workspaces">{views.map(item => <button className={`nav-item ${view === item.id ? 'active' : ''}`} key={item.id} onClick={() => navigate(item.id)}><item.icon size={19} aria-hidden="true" />{item.label}
        {item.id === 'references' && <span className="nav-count">{activeReferences.length}</span>}{item.id === 'knowledge' && <span className="nav-count">{snapshot.knowledge.length}</span>}
      </button>)}</nav>
      <div className="sidebar-section-heading"><span>COLLECTIONS</span><button className="icon-button" aria-label="New collection" disabled={!connected} onClick={() => { setCollectionError(''); setCollectionDraft({ id: crypto.randomUUID(), revision: 0, name: '', parentId: collectionId }); }}><Plus size={16} /></button></div>
      <button className={`collection-link ${view === 'references' && scope === 'all' && !collectionId ? 'selected' : ''}`} onClick={() => changeScope('all')}><Folder size={16} aria-hidden="true" />All references<span className="nav-count">{activeReferences.length}</span></button>
      <div className="collection-tree">{orderedCollections().map(collection => <div className="collection-tree-row" key={collection.id}>
        <button className={`collection-link ${collectionId === collection.id ? 'selected' : ''}`} style={{ paddingLeft: 12 + depth(collection) * 14 }} onClick={() => changeScope('all', collection.id)}><Folder size={16} aria-hidden="true" /><span className="collection-name">{collection.name}</span><span className="nav-count">{activeReferences.filter(r => r.collectionIds.includes(collection.id)).length}</span></button>
        <button className="collection-edit" aria-label={`Edit collection ${collection.name}`} onClick={() => { setCollectionError(''); setCollectionDraft({ ...collection }); }}><MoreHorizontal size={16} /></button>
      </div>)}</div>
      {snapshot.collections.length === 0 && <p className="sidebar-hint">Organize sources into projects.</p>}
      {collectionDraft && <form className="collection-form" onSubmit={saveCollection}><ErrorMessage error={collectionError} /><fieldset disabled={savingCollection}><label>Collection name<input autoFocus required value={collectionDraft.name} onChange={e => setCollectionDraft({ ...collectionDraft, name: e.target.value })} /></label>
        <label>Parent collection<select value={collectionDraft.parentId || ''} onChange={e => setCollectionDraft({ ...collectionDraft, parentId: e.target.value || null })}><option value="">None (top level)</option>{snapshot.collections.filter(c => c.id !== collectionDraft.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="field-row"><button className="primary" type="submit">Save collection</button><button className="text-button" type="button" onClick={() => setCollectionDraft(null)}>Cancel</button></div></fieldset></form>}
      <div className="sidebar-tools"><button className={`collection-link ${view === 'references' && scope === 'duplicates' ? 'selected' : ''}`} onClick={() => changeScope('duplicates')}><Copy size={16} aria-hidden="true" />Duplicate candidates<span className="nav-count">{duplicateIds.size}</span></button>
        <button className={`collection-link ${view === 'references' && scope === 'trash' ? 'selected' : ''}`} onClick={() => changeScope('trash')}><Trash2 size={16} aria-hidden="true" />Trash<span className="nav-count">{snapshot.references.filter(r => r.trashed).length}</span></button></div>
      <div className="sidebar-footer"><div><ShieldCheck size={17} aria-hidden="true" /><strong>Local by design</strong></div><p>Your library stays on this device.<br />More space for your next idea.</p><small>RESEARCH WORKBENCH / 01</small></div>
    </aside>
    <main className="main-workspace">
      <header className="topbar"><div className="breadcrumbs"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button><span className="breadcrumb-root">My research</span><ChevronRight size={13} aria-hidden="true" /><strong>{views.find(v => v.id === view)?.label}</strong></div><span className={`connection-label ${connected ? '' : 'offline'}`}><span className="local-dot" />{connected ? 'Local library connected' : 'Connecting to library…'}</span></header>
      <section className="page-heading"><div><span className="eyebrow"><Sparkles size={12} aria-hidden="true" /> YOUR RESEARCH, IN FOCUS</span><h1>{titles[view][0]}</h1><p>{titles[view][1]}</p></div>{view === 'references' && <button className="primary new-reference" aria-label="+ New reference" disabled={!connected} onClick={createReference}><Plus size={16} aria-hidden="true" />New reference</button>}</section>
      <div className="stats-strip"><div><span className="stat-icon cyan"><BookOpen size={19} aria-hidden="true" /></span><span className="stat-copy"><strong>{activeReferences.length}</strong><span>References</span></span></div><div><span className="stat-icon violet"><Layers3 size={19} aria-hidden="true" /></span><span className="stat-copy"><strong>{snapshot.knowledge.length}</strong><span>Knowledge items</span></span></div><div><span className="stat-icon teal"><CheckCheck size={19} aria-hidden="true" /></span><span className="stat-copy"><strong>{snapshot.tasks.filter(t => t.status !== 'done').length}</strong><span>Open tasks</span></span></div><span className="stats-note"><ShieldCheck size={14} aria-hidden="true" /> Private workspace</span></div>
      {error && <div className="global-error" role="alert"><span>{error}</span><button onClick={() => { void refresh().catch(e => setError((e as Error).message)); }}>Retry connection</button></div>}
      {view === 'references' && <section className="library-workspace"><div className="library-main"><div className="library-toolbar"><div><h2>{scopeLabel}</h2><span className="muted">{visible.length} {visible.length === 1 ? 'reference' : 'references'}</span></div><div className="search-controls"><label className="search-field"><Search size={16} aria-hidden="true" /><input ref={searchRef} aria-label="Search references" placeholder="Search your library…" value={search} onChange={e => setSearch(e.target.value)} /><kbd>Ctrl F</kbd></label><select aria-label="Filter by tag" value={tag || ''} onChange={e => setTag(e.target.value || null)}><option value="">All tags</option>{tags.map(t => <option key={t}>{t}</option>)}</select></div></div>
        {scope === 'duplicates' && <div className="notice compact">Candidates share a DOI, or a title and year. Review them before moving extras to trash; automatic merging is not implemented.</div>}
        <ReferenceList items={visible} selectedId={selected?.id || null} onSelect={select} loading={loading} />
      </div>{selected ? <ReferenceEditor key={`${selected.id}:${selected.revision}`} item={selected} collections={snapshot.collections} onSaved={savedReference} onDirty={onDirty} /> : <aside className="detail-empty"><EmptyState title="A closer look">Select a reference to view its details, or add something new to your library.</EmptyState></aside>}</section>}
      {view === 'knowledge' && <><div className="view-filter"><label>Category<select value={collectionId || ''} onChange={e => { if (canLeave()) { dirty.current = false; setCollectionId(e.target.value || null); } }}><option value="">All categories</option>{snapshot.collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><KnowledgeView key={collectionId || 'all'} snapshot={snapshot} collectionId={collectionId} onSaved={refresh} onDirty={onDirty} /></>}
      {view === 'tasks' && <TasksView snapshot={snapshot} onSaved={refresh} onDirty={onDirty} />}
      {view === 'interchange' && <InterchangeView references={snapshot.references} onImported={refresh} onDirty={onDirty} />}
      <footer className="workspace-footer"><span>Research Workbench · 0.1.0</span><span>Built for curious minds.</span></footer>
    </main>
  </div>;
}
