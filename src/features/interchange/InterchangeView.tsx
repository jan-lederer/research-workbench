import { useEffect, useState } from 'react';
import { libraryClient } from '../../bridge/client';
import type { Format, Reference } from '../../bridge/types';
import { ErrorMessage } from '../../components/Shared';

export function InterchangeView({ references, onImported, onDirty }: { references: Reference[]; onImported: () => Promise<void>; onDirty: (value: boolean) => void }) {
  const [input, setInput] = useState(''); const [importFormat, setImportFormat] = useState<Format>('csl_json');
  const [exportFormat, setExportFormat] = useState<Format>('csl_json'); const [output, setOutput] = useState('');
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false); const [ids, setIds] = useState<string[]>([]);
  useEffect(() => { onDirty(input.length > 0); }, [input, onDirty]); useEffect(() => () => onDirty(false), [onDirty]);
  async function importData() {
    setBusy(true); setError(''); setMessage(''); setWarnings([]);
    try {
      if (importFormat === 'snapshot') { await libraryClient.restore(input); setMessage('Library snapshot restored.'); }
      else { const report = await libraryClient.import(input, importFormat); setMessage(`Imported ${report.references.length} reference${report.references.length === 1 ? '' : 's'}.`); setWarnings(report.warnings); }
      setInput(''); await onImported();
    } catch(e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function exportData() {
    setBusy(true); setError(''); setMessage(''); setWarnings([]);
    try { const report = await libraryClient.export(ids, exportFormat); setOutput(report.text); setWarnings(report.warnings); }
    catch(e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  function download() {
    const blob = new Blob([output], { type: exportFormat === 'ris' || exportFormat === 'text' ? 'text/plain;charset=utf-8' : 'application/json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url;
    anchor.download = `research-${exportFormat}.${exportFormat === 'ris' ? 'ris' : exportFormat === 'text' ? 'txt' : 'json'}`;
    anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="interchange"><ErrorMessage error={error} />{message && <p className="success-message" role="status">{message}</p>}
    {warnings.length > 0 && <div className="notice" role="status">{warnings.map((warning,i) => <p key={i}>{warning}</p>)}</div>}
    <div className="transfer-grid"><section className="transfer-panel"><span className="eyebrow">BRING YOUR RESEARCH</span><h2>Import a library</h2><p className="muted">CSL-JSON or basic RIS for references. Snapshots restore a complete library into an empty database.</p>
      <fieldset disabled={busy} className="form-fields"><label>Import format<select value={importFormat} onChange={e => setImportFormat(e.target.value as Format)}><option value="csl_json">CSL-JSON</option><option value="ris">RIS (basic)</option><option value="snapshot">Library snapshot</option></select></label>
        <label className="file-label">Choose import file<input type="file" accept=".json,.ris,.txt" onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return;
          if (file.size > 10 * 1024 * 1024) { setError('Import limit is 10 MiB'); return; }
          try { setInput(await file.text()); } catch { setError('Unable to read the selected file'); }
        }} /></label>
        <label>Import content<textarea rows={12} value={input} onChange={e => setInput(e.target.value)} placeholder='Paste your records here…' /></label>
        <button className="primary" disabled={!input.trim()} onClick={importData}>{busy ? 'Working…' : importFormat === 'snapshot' ? 'Restore snapshot' : 'Import references'}</button>
      </fieldset>
    </section><section className="transfer-panel"><span className="eyebrow">TAKE IT WITH YOU</span><h2>Export your research</h2><p className="muted">Your research stays yours. Export metadata, a basic text bibliography, or a portable recovery snapshot.</p>
      <fieldset disabled={busy} className="form-fields"><label>Export format<select value={exportFormat} onChange={e => { setExportFormat(e.target.value as Format); setOutput(''); }}><option value="csl_json">CSL-JSON</option><option value="ris">RIS (basic)</option><option value="text">Basic text bibliography</option><option value="snapshot">Full library snapshot</option></select></label>
        {exportFormat !== 'snapshot' && <details><summary>{ids.length ? `${ids.length} selected references` : 'All active references'}</summary><div className="export-selection">{references.filter(r => !r.trashed).map(r => <label key={r.id}><input type="checkbox" checked={ids.includes(r.id)} onChange={e => setIds(e.target.checked ? [...ids,r.id] : ids.filter(id => id !== r.id))} />{r.title}</label>)}</div></details>}
        <button className="primary" onClick={exportData}>Generate export</button>
        <label>Export content<textarea rows={12} value={output} readOnly placeholder="Your export will appear here." /></label>
        <button className="subtle" disabled={!output} onClick={download}>Download export</button>
      </fieldset>
    </section></div>
  </section>;
}
