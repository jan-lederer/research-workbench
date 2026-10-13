import { useEffect, useState } from 'react';
import { libraryClient } from '../../bridge/client';
import type { Snapshot, Task, TaskStatus } from '../../bridge/types';
import { EmptyState, ErrorMessage, ReferenceSelect } from '../../components/Shared';

function blank(): Task { return { id: crypto.randomUUID(), revision: 0, referenceId: null, title: '', taskType: 'read', dueDate: null, priority: 1, status: 'todo' }; }
const statuses: { id: TaskStatus; label: string }[] = [{ id: 'todo', label: 'To do' }, { id: 'doing', label: 'In progress' }, { id: 'done', label: 'Completed' }];
export function TasksView({ snapshot, onSaved, onDirty }: { snapshot: Snapshot; onSaved: () => Promise<void>; onDirty: (value: boolean) => void }) {
  const [draft, setDraft] = useState<Task>(blank); const [dirty, setDirty] = useState(false);
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]); useEffect(() => () => onDirty(false), [onDirty]);
  function update(patch: Partial<Task>) { setDraft(d => ({ ...d, ...patch })); setDirty(true); }
  function select(item: Task) { if (dirty && !window.confirm('Discard unsaved task edits?')) return; setDraft(structuredClone(item)); setDirty(false); setError(''); }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try { setDraft(await libraryClient.saveTask(draft)); setDirty(false); await onSaved(); }
    catch(e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  const today = new Date().toLocaleDateString('en-CA');
  return <div className="workspace-split task-workspace">
    <section className="task-area"><div className="section-toolbar"><p className="muted">A clear next step for every source.</p><button className="primary" onClick={() => select(blank())}>+ New task</button></div>
      {snapshot.tasks.length === 0 && <EmptyState title="Give your research a little direction">Plan what to read, borrow, evaluate, or write next.</EmptyState>}
      <div className="task-board">{statuses.map(status => <section className={`task-column ${status.id}`} key={status.id}><h3><span className="status-dot" />{status.label}<span className="count">{snapshot.tasks.filter(t => t.status === status.id).length}</span></h3>
        {snapshot.tasks.filter(task => task.status === status.id).sort((a,b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.priority - a.priority).map(task => <button className={`task-card ${draft.id === task.id ? 'active' : ''}`} key={task.id} onClick={() => select(task)}>
          <span className="eyebrow">{task.taskType}</span><h4>{task.title}</h4>
          {task.referenceId && <p>{snapshot.references.find(r => r.id === task.referenceId)?.title}</p>}
          <div className="task-meta"><span className={`priority priority-${task.priority}`}>{['No priority','Normal','High','Urgent'][task.priority]}</span><span className={task.dueDate && task.dueDate < today && task.status !== 'done' ? 'overdue' : ''}>{task.dueDate || 'No due date'}</span></div>
        </button>)}
      </section>)}</div>
    </section>
    <form className="editor" onSubmit={save} aria-label="Task editor"><div className="panel-title"><div><span className="eyebrow">TASK PLANNER</span><h2>{draft.revision ? 'Edit task' : 'Plan your next step'}</h2></div><span className="badge">{dirty ? 'Unsaved' : draft.revision ? 'Saved' : 'Draft'}</span></div>
      <ErrorMessage error={error} /><fieldset disabled={saving} className="form-fields">
        <label>Task title<input required value={draft.title} onChange={e => update({ title: e.target.value })} placeholder="Read the methods section" /></label>
        <label>Task type<input required list="task-types" value={draft.taskType} onChange={e => update({ taskType: e.target.value })} /><datalist id="task-types">{['read', 'borrow', 'evaluate', 'excerpt', 'verify', 'obtain', 'return', 'copy', 'discuss', 'write'].map(type => <option key={type}>{type}</option>)}</datalist></label>
        <ReferenceSelect references={snapshot.references} value={draft.referenceId} onChange={referenceId => update({ referenceId })} />
        <label>Due date<input type="date" value={draft.dueDate || ''} onChange={e => update({ dueDate: e.target.value || null })} /></label>
        <label>Priority<select value={draft.priority} onChange={e => update({ priority: Number(e.target.value) })}>{['No priority', 'Normal', 'High', 'Urgent'].map((priority,i) => <option key={priority} value={i}>{priority}</option>)}</select></label>
        <label>Status<select value={draft.status} onChange={e => update({ status: e.target.value as TaskStatus })}>{statuses.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
        <button className="primary" type="submit">{saving ? 'Saving…' : 'Save task'}</button>
      </fieldset>
    </form>
  </div>;
}
