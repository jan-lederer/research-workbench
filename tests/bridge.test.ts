import { beforeEach, describe, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ enabled: false, invoke: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => native.enabled, invoke: native.invoke }));
import { command, libraryClient } from '../src/bridge/client';

beforeEach(() => { native.enabled = false; native.invoke.mockReset(); });
describe('transport boundary', () => {
  it('uses the Tauri command with its typed arguments on desktop', async () => {
    native.enabled = true; native.invoke.mockResolvedValue({ references: [] });
    await libraryClient.snapshot(); expect(native.invoke).toHaveBeenCalledWith('library_snapshot', {});
  });
  it('sends browser requests to the Rust adapter and returns data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: ['result'] }) }); vi.stubGlobal('fetch', fetchMock);
    expect(await command('list_references', { query: { text: 'research' } })).toEqual(['result']);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ command: 'list_references', args: { query: { text: 'research' } } });
  });
  it('propagates revision conflicts instead of treating an HTTP response as success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'Record changed' }) }));
    await expect(command('save_reference')).rejects.toThrow('Record changed');
  });
  it('provides an actionable error when the backend is absent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    await expect(libraryClient.snapshot()).rejects.toThrow('npm run dev:backend');
  });
  it('normalizes Tauri string errors', async () => {
    native.enabled = true; native.invoke.mockRejectedValue('Invalid title');
    await expect(libraryClient.snapshot()).rejects.toThrow('Invalid title');
  });
});
