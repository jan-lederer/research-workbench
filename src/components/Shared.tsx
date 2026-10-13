import type { Collection, Reference } from '../bridge/types';
import { Orbit } from 'lucide-react';

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="empty-state"><span className="empty-mark" aria-hidden="true"><Orbit size={28} /></span><h3>{title}</h3><p>{children}</p></div>;
}
export function ReferenceSelect({ references, value, onChange }: { references: Reference[]; value: string | null; onChange: (value: string | null) => void }) {
  return <label>Source reference<select value={value || ''} onChange={e => onChange(e.target.value || null)}>
    <option value="">Standalone / project</option>
    {references.filter(r => !r.trashed || r.id === value).map(r => <option key={r.id} value={r.id}>{r.title}{r.trashed ? ' (in trash)' : ''}</option>)}
  </select></label>;
}
export function CollectionChecks({ collections, selected, onChange }: { collections: Collection[]; selected: string[]; onChange: (ids: string[]) => void }) {
  return <fieldset className="collection-checks"><legend>Collections / categories</legend>
    {collections.length === 0 && <p className="muted">Create a collection in the sidebar to organize this item.</p>}
    {collections.map(c => <label key={c.id}><input type="checkbox" checked={selected.includes(c.id)} onChange={e => onChange(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />{c.name}</label>)}
  </fieldset>;
}
export function creatorLabel(reference: Reference) {
  return reference.creators.filter(c => c.role === 'author').map(c => c.literal || [c.given, c.family].filter(Boolean).join(' ')).join(', ') || 'No author';
}
export function ErrorMessage({ error }: { error: string }) { return error ? <p className="form-error" role="alert">{error}</p> : null; }
