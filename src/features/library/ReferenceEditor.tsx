import { useEffect, useState } from 'react';
import { libraryClient } from '../../bridge/client';
import type { Collection, Reference } from '../../bridge/types';
import { CollectionChecks, ErrorMessage } from '../../components/Shared';

const types = ['article-journal', 'article-magazine', 'article-newspaper', 'bill', 'book', 'broadcast', 'chapter', 'classic', 'collection', 'dataset', 'document', 'entry', 'entry-dictionary', 'entry-encyclopedia', 'event', 'figure', 'graphic', 'hearing', 'interview', 'legal_case', 'legislation', 'manuscript', 'map', 'motion_picture', 'musical_score', 'pamphlet', 'paper-conference', 'patent', 'performance', 'periodical', 'personal_communication', 'post', 'post-weblog', 'regulation', 'report', 'review', 'review-book', 'software', 'song', 'speech', 'standard', 'thesis', 'treaty', 'webpage'];
export function ReferenceEditor({ item, collections, onSaved, onDirty }: {
  item: Reference; collections: Collection[]; onSaved: (item: Reference) => Promise<void>; onDirty: (value: boolean) => void;
}) {
  const [draft, setDraft] = useState<Reference>(() => structuredClone(item));
  const [tagText, setTagText] = useState(item.tags.join(', '));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  function update(patch: Partial<Reference>) { setDraft(d => ({ ...d, ...patch })); setDirty(true); }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const saved = await libraryClient.saveReference({ ...draft, title: draft.title.trim(),
        tags: [...new Set(tagText.split(',').map(v => v.trim()).filter(Boolean))] });
      setDirty(false); onDirty(false); await onSaved(saved);
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  async function toggleTrash() {
    if (dirty && !window.confirm('Discard unsaved edits before changing trash status?')) return;
    setSaving(true); setError('');
    try { const saved = await libraryClient.saveReference({ ...item, trashed: !item.trashed }); setDirty(false); onDirty(false); await onSaved(saved); }
    catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  return <form className="editor" onSubmit={save} aria-label="Reference editor">
    <div className="panel-title"><div><span className="eyebrow">REFERENCE DETAILS</span><h2>{item.revision ? 'Edit reference' : 'New reference'}</h2></div><span className="badge">{dirty ? 'Unsaved' : item.revision ? 'Saved' : 'Draft'}</span></div>
    <ErrorMessage error={error} />
    <fieldset disabled={saving} className="form-fields">
      <label>Reference type<select value={draft.itemType} onChange={e => update({ itemType: e.target.value })}>
        {!types.includes(draft.itemType) && <option>{draft.itemType}</option>}
        {types.map(type => <option key={type} value={type}>{type.replaceAll('-', ' ').replaceAll('_', ' ')}</option>)}
      </select></label>
      <label>Title<textarea required rows={3} value={draft.title} onChange={e => update({ title: e.target.value })} placeholder="What are you reading?" /></label>
      <div className="field-heading"><h3>Creators</h3><button type="button" className="text-button" onClick={() => update({ creators: [...draft.creators, { given: '', family: '', literal: '', role: 'author', fields: {} }] })}>+ Add creator</button></div>
      {draft.creators.map((creator, index) => <div className="creator-form" key={index}>
        <div className="field-row"><label>Role<select value={creator.role} onChange={e => update({ creators: draft.creators.map((c,i) => i === index ? { ...c, role: e.target.value } : c) })}>
          {['author', 'editor', 'translator', 'composer', 'director', 'illustrator', 'interviewer', 'recipient', 'reviewed-author', 'collection-editor', 'container-author', 'original-author', ...(!['author', 'editor', 'translator', 'composer', 'director', 'illustrator', 'interviewer', 'recipient', 'reviewed-author', 'collection-editor', 'container-author', 'original-author'].includes(creator.role) ? [creator.role] : [])].map(role => <option key={role}>{role}</option>)}
        </select></label><button type="button" className="text-button" aria-label={`Remove creator ${index + 1}`} onClick={() => update({ creators: draft.creators.filter((_,i) => i !== index) })}>Remove</button></div>
        <div className="field-row"><label>Given name<input value={creator.given} onChange={e => update({ creators: draft.creators.map((c,i) => i === index ? { ...c, given: e.target.value, literal: '' } : c) })} /></label>
          <label>Family name<input value={creator.family} onChange={e => update({ creators: draft.creators.map((c,i) => i === index ? { ...c, family: e.target.value, literal: '' } : c) })} /></label></div>
        <label>Organization / literal name<input value={creator.literal} onChange={e => update({ creators: draft.creators.map((c,i) => i === index ? { ...c, literal: e.target.value, given: '', family: '' } : c) })} /></label>
      </div>)}
      <div className="field-row"><label>Year<input type="number" min={-9999} max={9999} value={draft.year ?? ''} onChange={e => update({ year: e.target.value ? Number(e.target.value) : null })} /></label>
        <label>DOI<input value={draft.doi} onChange={e => update({ doi: e.target.value })} placeholder="10.…" /></label></div>
      <label>URL<input value={draft.url} onChange={e => update({ url: e.target.value })} placeholder="https://…" /></label>
      <label>Publication / container title<input value={String(draft.fields['container-title'] ?? '')} onChange={e => update({ fields: { ...draft.fields, 'container-title': e.target.value } })} /></label>
      <div className="field-row">{[['volume', 'Volume'], ['issue', 'Issue'], ['page', 'Pages']].map(([key,label]) => <label key={key}>{label}<input value={String(draft.fields[key] ?? '')} onChange={e => update({ fields: { ...draft.fields, [key]: e.target.value } })} /></label>)}</div>
      <label>Publisher<input value={String(draft.fields.publisher ?? '')} onChange={e => update({ fields: { ...draft.fields, publisher: e.target.value } })} /></label>
      <label>Abstract<textarea rows={4} value={draft.abstractText} onChange={e => update({ abstractText: e.target.value })} /></label>
      <label>Tags <span className="muted">separated by commas</span><input value={tagText} onChange={e => { setTagText(e.target.value); setDirty(true); }} placeholder="methods, to read" /></label>
      <CollectionChecks collections={collections} selected={draft.collectionIds} onChange={ids => update({ collectionIds: ids })} />
      <details><summary>Preserved metadata</summary><p className="muted">Additional imported fields are retained when you save.</p><pre className="metadata">{JSON.stringify(draft.fields, null, 2)}</pre></details>
      <div className="editor-actions"><button className="primary" type="submit">{saving ? 'Saving…' : 'Save reference'}</button>
        {item.revision > 0 && <button className="subtle danger" type="button" onClick={toggleTrash}>{item.trashed ? 'Restore reference' : 'Move to trash'}</button>}</div>
    </fieldset>
  </form>;
}
