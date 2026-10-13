export interface Creator { given: string; family: string; literal: string; role: string; fields: Record<string, unknown> }
export interface Reference {
  id: string; revision: number; itemType: string; title: string; creators: Creator[];
  year: number | null; doi: string; url: string; abstractText: string; tags: string[];
  collectionIds: string[]; fields: Record<string, unknown>; trashed: boolean;
}
export interface Collection { id: string; revision: number; name: string; parentId: string | null }
export type KnowledgeKind = 'note' | 'quotation' | 'paraphrase' | 'summary' | 'comment' | 'idea';
export interface KnowledgeItem {
  id: string; revision: number; referenceId: string | null; kind: KnowledgeKind;
  title: string; text: string; locator: string; collectionIds: string[];
}
export type TaskStatus = 'todo' | 'doing' | 'done';
export interface Task {
  id: string; revision: number; referenceId: string | null; title: string;
  taskType: string; dueDate: string | null; priority: number; status: TaskStatus;
}
export interface Snapshot {
  version: number; references: Reference[]; collections: Collection[];
  knowledge: KnowledgeItem[]; tasks: Task[];
}
export type Format = 'csl_json' | 'ris' | 'snapshot' | 'text';
export interface ReferenceQuery { text: string; collectionId: string | null; tag: string | null; trashed: boolean }
export interface ImportReport { references: Reference[]; warnings: string[] }
export interface ExportReport { text: string; warnings: string[] }

export function newReference(collectionId: string | null = null): Reference {
  return { id: crypto.randomUUID(), revision: 0, itemType: 'article-journal', title: '',
    creators: [], year: null, doi: '', url: '', abstractText: '', tags: [],
    collectionIds: collectionId ? [collectionId] : [], fields: {}, trashed: false };
}
export const emptySnapshot: Snapshot = { version: 1, references: [], collections: [], knowledge: [], tasks: [] };
