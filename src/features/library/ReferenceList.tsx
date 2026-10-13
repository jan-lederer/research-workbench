import type { Reference } from '../../bridge/types';
import { creatorLabel, EmptyState } from '../../components/Shared';
import { BookOpen, FileText } from 'lucide-react';

export function ReferenceList({ items, selectedId, onSelect, loading }: { items: Reference[]; selectedId: string | null; onSelect: (item: Reference) => void; loading: boolean }) {
  return <div className="reference-list" aria-label="References" aria-busy={loading}>
    <div className="list-heading"><span>REFERENCE</span><span>YEAR</span></div>
    {items.length === 0 && !loading && <EmptyState title="Room for your next discovery">Add a reference or import your existing library to begin. Adjust your filters if you expected results.</EmptyState>}
    {items.map(item => <button key={item.id} className={`reference-row ${selectedId === item.id ? 'selected' : ''}`} onClick={() => onSelect(item)} aria-pressed={selectedId === item.id}>
      <span className="type-icon" aria-hidden="true">{item.itemType === 'book' ? <BookOpen size={20} /> : <FileText size={20} />}</span>
      <span className="reference-copy"><strong>{item.title}</strong><span>{creatorLabel(item)}</span><small>{item.fields['container-title'] ? String(item.fields['container-title']) : item.itemType.replaceAll('-', ' ')}</small>
        {item.tags.length > 0 && <span className="tag-line">{item.tags.slice(0,3).map(tag => <span className="tag" key={tag}>{tag}</span>)}</span>}</span>
      <span className="reference-year">{item.year ?? '—'}</span>
    </button>)}
  </div>;
}
