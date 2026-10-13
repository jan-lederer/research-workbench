import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from '../src/App';
import { libraryClient } from '../src/bridge/client';
import { emptySnapshot, newReference } from '../src/bridge/types';
import { ReferenceEditor } from '../src/features/library/ReferenceEditor';
import { KnowledgeView } from '../src/features/knowledge/KnowledgeView';
import { TasksView } from '../src/features/tasks/TasksView';
import { InterchangeView } from '../src/features/interchange/InterchangeView';

it('saves a reference with creators, normalized tags and preserved imported metadata', async () => {
  const user = userEvent.setup(); const item = newReference(); item.fields = { custom: { preserved: true } };
  const save = vi.spyOn(libraryClient, 'saveReference').mockImplementation(async item => ({ ...item, revision: 1 }));
  const onSaved = vi.fn().mockResolvedValue(undefined);
  render(<ReferenceEditor item={item} collections={[]} onSaved={onSaved} onDirty={vi.fn()} />);
  await user.type(screen.getByLabelText(/^Title$/), 'Evidence and discovery');
  await user.click(screen.getByRole('button', { name: '+ Add creator' }));
  await user.type(screen.getByLabelText('Given name'), 'Ana'); await user.type(screen.getByLabelText('Family name'), 'García');
  await user.type(screen.getByLabelText(/Tags/), ' methods, methods, research ');
  await user.click(screen.getByRole('button', { name: 'Save reference' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(save.mock.calls[0][0]).toMatchObject({ title: 'Evidence and discovery', tags: ['methods','research'], fields: { custom: { preserved: true } }, creators: [{ given: 'Ana', family: 'García', role: 'author' }] });
});
it('keeps the reference editor open and dirty when a save conflicts', async () => {
  const user = userEvent.setup(); vi.spyOn(libraryClient, 'saveReference').mockRejectedValue(new Error('Reload before saving'));
  const onSaved = vi.fn(); const onDirty = vi.fn();
  render(<ReferenceEditor item={newReference()} collections={[]} onSaved={onSaved} onDirty={onDirty} />);
  await user.type(screen.getByLabelText('Title'), 'Uncommitted title'); await user.click(screen.getByRole('button', { name: 'Save reference' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Reload before saving'); expect(onSaved).not.toHaveBeenCalled(); expect(onDirty).toHaveBeenLastCalledWith(true);
});
it('records a quotation with its source and page locator', async () => {
  const user = userEvent.setup(); const source = { ...newReference(), title: 'Primary source', revision: 1 };
  const save = vi.spyOn(libraryClient, 'saveKnowledge').mockImplementation(async item => ({ ...item, revision: 1 }));
  render(<KnowledgeView snapshot={{ ...emptySnapshot, references: [source] }} collectionId={null} onSaved={vi.fn().mockResolvedValue(undefined)} onDirty={vi.fn()} />);
  await user.selectOptions(screen.getByLabelText('Knowledge type'), 'quotation'); await user.type(screen.getByLabelText('Knowledge title'), 'Central claim');
  await user.type(screen.getByLabelText('Text'), 'The important words.'); await user.selectOptions(screen.getByLabelText('Source reference'), source.id); await user.type(screen.getByLabelText('Page / locator'), 'p. 42');
  await user.click(screen.getByRole('button', { name: 'Save knowledge item' })); await waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0][0]).toMatchObject({ kind: 'quotation', referenceId: source.id, locator: 'p. 42' });
});
it('saves task state and priority and retains its revision for later edits', async () => {
  const user = userEvent.setup(); const save = vi.spyOn(libraryClient, 'saveTask').mockImplementation(async item => ({ ...item, revision: item.revision + 1 }));
  render(<TasksView snapshot={emptySnapshot} onSaved={vi.fn().mockResolvedValue(undefined)} onDirty={vi.fn()} />);
  await user.type(screen.getByLabelText('Task title'), 'Review evidence'); await user.selectOptions(screen.getByLabelText('Priority'), '3'); await user.selectOptions(screen.getByLabelText('Status'), 'doing');
  await user.click(screen.getByRole('button', { name: 'Save task' })); await screen.findByText('Saved');
  await user.selectOptions(screen.getByLabelText('Status'), 'done'); await user.click(screen.getByRole('button', { name: 'Save task' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2)); expect(save.mock.calls[1][0]).toMatchObject({ revision: 1, status: 'done', priority: 3 });
});
it('surfaces import diagnostics and refreshes only after a successful import', async () => {
  const user = userEvent.setup(); const imported = vi.spyOn(libraryClient, 'import').mockResolvedValue({ references: [newReference()], warnings: ['Metadata only'] }); const onImported = vi.fn().mockResolvedValue(undefined);
  render(<InterchangeView references={[]} onImported={onImported} onDirty={vi.fn()} />);
  await user.type(screen.getByLabelText('Import content'), 'records'); await user.click(screen.getByRole('button', { name: 'Import references' }));
  expect(await screen.findByText('Imported 1 reference.')).toBeInTheDocument(); expect(screen.getByText('Metadata only')).toBeInTheDocument(); expect(imported).toHaveBeenCalledWith('records', 'csl_json'); expect(onImported).toHaveBeenCalledTimes(1);
});
it('protects unsaved reference edits when navigating to another workspace', async () => {
  const user = userEvent.setup(); const item = { ...newReference(), title: 'Existing source', revision: 1 };
  vi.spyOn(libraryClient, 'snapshot').mockResolvedValue({ ...emptySnapshot, references: [item] }); vi.spyOn(libraryClient, 'duplicates').mockResolvedValue([]); vi.spyOn(libraryClient, 'references').mockResolvedValue([item]);
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<App />); await screen.findByDisplayValue('Existing source'); await user.type(screen.getByLabelText('Title'), ' edited');
  await user.click(screen.getByRole('button', { name: /Knowledge 0/ }));
  expect(confirm).toHaveBeenCalled(); expect(screen.getByRole('form', { name: 'Reference editor' })).toBeInTheDocument(); expect(screen.getByLabelText('Title')).toHaveValue('Existing source edited');
});
