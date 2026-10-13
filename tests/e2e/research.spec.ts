import { expect, test } from '@playwright/test';

test('real Rust library journey persists references, knowledge, tasks and exports', async ({ page, request }) => {
  const suffix = Date.now().toString(); const title = `Research journey ${suffix}`;
  await page.goto('/'); await expect(page.getByText('Local library connected')).toBeVisible();
  await page.getByRole('button', { name: 'New collection', exact: true }).click();
  await page.getByLabel('Collection name', { exact: true }).fill(`Methods ${suffix}`);
  await page.getByRole('button', { name: 'Save collection', exact: true }).click();
  await expect(page.getByRole('button', { name: `Edit collection Methods ${suffix}`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: '+ New reference', exact: true }).click();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
  await page.getByRole('button', { name: '+ Add creator', exact: true }).click();
  await page.getByLabel('Given name', { exact: true }).fill('Ana');
  await page.getByLabel('Family name', { exact: true }).fill('García');
  await page.getByLabel('Year', { exact: true }).fill('2026');
  await page.getByLabel('DOI', { exact: true }).fill(`10.1234/${suffix}`);
  await page.getByLabel(/Tags/).fill('methods, to read');
  await page.getByRole('checkbox', { name: `Methods ${suffix}`, exact: true }).check();
  await page.getByRole('button', { name: 'Save reference', exact: true }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload(); await expect(page.getByRole('button', { name: new RegExp(title) })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(title) }).click();
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(title);
  await page.getByRole('button', { name: /^Knowledge/ }).click();
  await page.getByRole('combobox', { name: 'Knowledge type', exact: true }).selectOption('quotation');
  await page.getByLabel('Knowledge title', { exact: true }).fill(`Key insight ${suffix}`);
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Good evidence connects ideas.');
  await page.getByRole('combobox', { name: 'Source reference', exact: true }).selectOption({ label: title });
  await page.getByLabel('Page / locator', { exact: true }).fill('p. 42');
  await page.getByRole('button', { name: 'Save knowledge item', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Key insight ${suffix}`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByLabel('Task title', { exact: true }).fill(`Read source ${suffix}`);
  await page.getByRole('combobox', { name: 'Source reference', exact: true }).selectOption({ label: title });
  await page.getByLabel('Due date', { exact: true }).fill('2026-11-01');
  await page.getByRole('combobox', { name: 'Priority', exact: true }).selectOption('2');
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('doing');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Read source ${suffix}`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Import / export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Export format', exact: true }).selectOption('snapshot');
  await page.getByRole('button', { name: 'Generate export', exact: true }).click();
  await expect.poll(async () => page.getByRole('textbox', { name: 'Export content', exact: true }).inputValue()).toContain(title);
  const snapshot = JSON.parse(await page.getByRole('textbox', { name: 'Export content', exact: true }).inputValue());
  expect(snapshot.knowledge.some((k: { locator: string }) => k.locator === 'p. 42')).toBeTruthy();
  expect(snapshot.tasks.some((t: { title: string; dueDate: string }) => t.title === `Read source ${suffix}` && t.dueDate === '2026-11-01')).toBeTruthy();
  await page.screenshot({ path: 'test-results/research-workbench.png', fullPage: true });
  // The actual backend denies cross-origin writes and unknown commands.
  const denied = await request.post('http://127.0.0.1:4318/api/command', { headers: { Origin: 'https://example.com' }, data: { command: 'library_snapshot', args: {} } });
  expect(denied.status()).toBe(403);
  const unknown = await request.post('http://127.0.0.1:4318/api/command', { data: { command: 'unknown', args: {} } });
  expect(unknown.status()).toBe(400);
});

test('real imports support search, duplicate review, trash and atomic rejection', async ({ page, request }) => {
  const suffix = Date.now().toString();
  const title = `Imported study ${suffix}`;
  const records = [
    { type: 'book', title: `${title} A`, DOI: `10.2345/${suffix}`, keyword: 'integration' },
    { type: 'book', title: `${title} B`, DOI: `https://doi.org/10.2345/${suffix}`, keyword: 'integration' },
  ];
  await page.goto('/'); await expect(page.getByText('Local library connected')).toBeVisible();
  await page.getByRole('button', { name: 'Import / export', exact: true }).click();
  await page.getByRole('textbox', { name: 'Import content', exact: true }).fill(JSON.stringify(records));
  await page.getByRole('button', { name: 'Import references', exact: true }).click();
  await expect(page.getByText('Imported 2 references.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Duplicate candidates/ }).click();
  await page.getByRole('textbox', { name: 'Search references', exact: true }).fill(title);
  await expect(page.getByRole('button', { name: new RegExp(`${title} A`) })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`${title} B`) })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`${title} A`) }).click();
  await page.getByRole('button', { name: 'Move to trash', exact: true }).click();
  await page.getByRole('button', { name: /^Trash/ }).click();
  await page.getByRole('button', { name: new RegExp(`${title} A`) }).click();
  await page.getByRole('button', { name: 'Restore reference', exact: true }).click();
  await page.getByRole('button', { name: /^All references/ }).click();
  await expect(page.getByRole('button', { name: new RegExp(`${title} A`) })).toBeVisible();
  const before = await request.post('/api/command', { data: { command: 'library_snapshot', args: {} } });
  const count = (await before.json()).data.references.length;
  await page.getByRole('button', { name: 'Import / export', exact: true }).click();
  await page.getByRole('textbox', { name: 'Import content', exact: true }).fill(JSON.stringify([{ type: 'book', title: 'Must roll back' }, { type: 'book', title: '' }]));
  await page.getByRole('button', { name: 'Import references', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Title is required');
  const after = await request.post('/api/command', { data: { command: 'library_snapshot', args: {} } });
  expect((await after.json()).data.references.length).toBe(count);
});
