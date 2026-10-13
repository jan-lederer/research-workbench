import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Collection, ExportReport, Format, ImportReport, KnowledgeItem, Reference, ReferenceQuery, Snapshot, Task } from './types';

// Only this module knows how the desktop and development transports work.
export async function command<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isTauri()) {
    try { return await invoke<T>(name, args); }
    catch (error) { throw new Error(String(error)); }
  }
  let response: Response;
  try {
    response = await fetch('/api/command', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: name, args }) });
  } catch { throw new Error('Cannot connect to the Rust backend. Start npm run dev:backend, then retry.'); }
  let payload: { data?: T; error?: string };
  try { payload = await response.json(); }
  catch { throw new Error('Rust backend is unavailable. Start npm run dev:backend, then retry.'); }
  if (!response.ok || payload.error) { throw new Error(payload.error || 'Backend request failed'); }
  return payload.data as T;
}

export const libraryClient = {
  snapshot: () => command<Snapshot>('library_snapshot'),
  references: (query: ReferenceQuery) => command<Reference[]>('list_references', { query }),
  saveReference: (item: Reference) => command<Reference>('save_reference', { item }),
  saveCollection: (item: Collection) => command<Collection>('save_collection', { item }),
  saveKnowledge: (item: KnowledgeItem) => command<KnowledgeItem>('save_knowledge', { item }),
  saveTask: (item: Task) => command<Task>('save_task', { item }),
  import: (text: string, format: Format) => command<ImportReport>('import_references', { text, format }),
  export: (ids: string[], format: Format) => command<ExportReport>('export_references', { ids, format }),
  restore: (text: string) => command<void>('restore_snapshot', { text }),
  duplicates: () => command<string[][]>('find_duplicates'),
};
