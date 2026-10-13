import { useEffect, useState } from 'react';
import { libraryClient } from '../../bridge/client';
import type { KnowledgeItem, KnowledgeKind, Snapshot } from '../../bridge/types';
import { CollectionChecks, EmptyState, ErrorMessage, ReferenceSelect } from '../../components/Shared';

const kinds: KnowledgeKind[] = ['note', 'quotation', 'paraphrase', 'summary', 'comment', 'idea'];
function blank(): KnowledgeItem { return { id: crypto.randomUUID(), revision: 0, referenceId: null, kind: 'note', title: '', text: '', locator: '', collectionIds: [] }; }
export function KnowledgeView({ snapshot, collectionId, onSaved, onDirty }: {
  snapshot: Snapshot; collectionId: string | null; onSaved: () => Promise<void>; onDirty: (value: boolean) => void;
}) {
  const [draft, setDraft] = useState<KnowledgeItem>(() => ({ ...blank(), collectionIds: collectionId ? [collectionId] : [] }));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  function update(patch: Partial<KnowledgeItem>) { setDraft(d => ({ ...d, ...patch })); setDirty(true); }
  function select(item: KnowledgeItem) {
    if (dirty && !window.confirm('Discard unsaved knowledge edits?')) return;
    setDraft(structuredClone(item)); setDirty(false); setError('');
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError('');
    try { const item = await libraryClient.saveKnowledge(draft); setDraft(item); setDirty(false); await onSaved(); }
    catch(e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  const items = snapshot.knowledge.filter(k => (!collectionId || k.collectionIds.includes(collectionId)) && (filter === 'all' || k.kind === filter));
  return <div className="workspace-split">
    <section className="knowledge-list"><div className="section-toolbar"><label>Show<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All knowledge</option>{kinds.map(kind => <option key={kind}>{kind}</option>)}</select></label>
      <button className="primary" onClick={() => select({ ...blank(), collectionIds: collectionId ? [collectionId] : [] })}>+ New knowledge item</button></div>
      {items.length === 0 && <EmptyState title="Make ideas your own">Collect quotations, connect insights, and keep your own thoughts close to their sources.</EmptyState>}
      <div className="knowledge-grid">{items.map(item => <button key={item.id} className={`knowledge-card ${draft.id === item.id ? 'active' : ''}`} onClick={() => select(item)}>
        <span className={`kind-label kind-${item.kind}`}>{item.kind}</span><h3>{item.title}</h3><p>{item.text}</p>
        <span className="card-source">{snapshot.references.find(r => r.id === item.referenceId)?.title || 'Independent thought'}{item.locator ? ` · ${item.locator}` : ''}</span>
      </button>)}</div>
    </section>
    <form className="editor" onSubmit={save} aria-label="Knowledge editor"><div className="panel-title"><div><span className="eyebrow">KNOWLEDGE ORGANIZER</span><h2>{draft.revision ? 'Edit knowledge' : 'Capture an idea'}</h2></div><span className="badge">{dirty ? 'Unsaved' : draft.revision ? 'Saved' : 'Draft'}</span></div>
      <ErrorMessage error={error} /><fieldset disabled={saving} className="form-fields">
        <label>Knowledge type<select value={draft.kind} onChange={e => update({ kind: e.target.value as KnowledgeKind })}>{kinds.map(kind => <option key={kind}>{kind}</option>)}</select></label>
        <label>Knowledge title<input required value={draft.title} onChange={e => update({ title: e.target.value })} placeholder="The main idea, in a few words" /></label>
        <label>Text<textarea required rows={10} value={draft.text} onChange={e => update({ text: e.target.value })} placeholder="A quotation, a connection, a question…" /></label>
        <ReferenceSelect references={snapshot.references} value={draft.referenceId} onChange={referenceId => update({ referenceId })} />
        <label>Page / locator<input value={draft.locator} onChange={e => update({ locator: e.target.value })} placeholder="e.g. p. 42, chapter 3" /></label>
        <CollectionChecks collections={snapshot.collections} selected={draft.collectionIds} onChange={collectionIds => update({ collectionIds })} />
        <button className="primary" type="submit">{saving ? 'Saving…' : 'Save knowledge item'}</button>
      </fieldset>
    </form>
  </div>;
}
