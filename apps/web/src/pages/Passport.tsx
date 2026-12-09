import { useEffect, useRef, useState } from 'react';
import { inspectJson } from '../lib/preview.mjs';
import examplePassport from '../../../../tests/fixtures/attestara/C19/expected.json';
import { Icon, TrustPanel } from '../ui/Studio';

type EvidenceReference = { path: string; digest: string };
type PassportData = {
  schema_version: '1';
  status: 'complete' | 'partial' | 'unverified';
  release_id: string;
  source_revision: string;
  subject_digest: string;
  evidence_digest: string;
  policy_digest: string;
  policy_decision: 'pass' | 'fail' | 'unknown';
  verification: 'unverified' | 'rejected';
  evidence_references: EvidenceReference[];
  warnings: string[];
  report_digest: string;
};

const fields = new Set(['schema_version', 'status', 'release_id', 'source_revision', 'subject_digest', 'evidence_digest', 'policy_digest', 'policy_decision', 'verification', 'evidence_references', 'warnings', 'report_digest']);
const digest = /^sha256:[a-f0-9]{64}$/;
const path = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '' && [...value].length <= 4096;

function readPassport(source: string, maxBytes: number): PassportData {
  const value = inspectJson(source, maxBytes).value as Record<string, unknown>;
  if (value.schema_version !== '1') throw new Error('Choose a version 1 Attestara passport.');
  if (Object.keys(value).length !== fields.size || Object.keys(value).some(key => !fields.has(key)) ||
      !text(value.release_id) || !text(value.source_revision) ||
      ![value.subject_digest, value.evidence_digest, value.policy_digest, value.report_digest].every(item => typeof item === 'string' && digest.test(item)) ||
      !['complete', 'partial', 'unverified'].includes(value.status as string) ||
      !['pass', 'fail', 'unknown'].includes(value.policy_decision as string) ||
      !['unverified', 'rejected'].includes(value.verification as string) ||
      !Array.isArray(value.evidence_references) || value.evidence_references.length > 2000 ||
      !value.evidence_references.every(item => record(item) && Object.keys(item).length === 2 && text(item.path) && path.test(item.path) && typeof item.digest === 'string' && digest.test(item.digest)) ||
      !Array.isArray(value.warnings) || !value.warnings.every(text)) {
    throw new Error('Choose a valid version 1 Attestara passport.');
  }
  const references = value.evidence_references as EvidenceReference[];
  if (value.status === 'complete' && value.policy_decision === 'unknown' ||
      value.status === 'unverified' && value.verification !== 'unverified' ||
      new Set(references.map(reference => reference.path)).size !== references.length ||
      references.some((reference, index) => index > 0 && reference.path < references[index - 1].path)) {
    throw new Error('Choose a valid version 1 Attestara passport.');
  }
  return value as PassportData;
}

export function Passport({ maxPreviewBytes }: { maxPreviewBytes: number }) {
  const [passport, setPassport] = useState<PassportData | null>(null);
  const [sample, setSample] = useState(false);
  const [status, setStatus] = useState('No passport selected.');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const activeReader = useRef<FileReader | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const resultHeading = useRef<HTMLHeadingElement | null>(null);
  const generation = useRef(0);

  useEffect(() => () => { generation.current++; activeReader.current?.abort(); }, []);
  useEffect(() => { if (passport) resultHeading.current?.focus(); }, [passport]);

  function cancel() {
    generation.current++;
    activeReader.current?.abort();
    activeReader.current = null;
    setReading(false);
    setPassport(null);
    setSample(false);
    setError('');
    setStatus('File reading cancelled.');
  }

  function load(file: File | undefined) {
    if (!file) return;
    generation.current++;
    activeReader.current?.abort();
    activeReader.current = null;
    const current = generation.current;
    setPassport(null);
    setSample(false);
    setError('');
    setReading(false);
    if (file.size === 0) { setStatus('No passport selected.'); setError('Passport file is empty.'); return; }
    if (file.size > maxPreviewBytes) { setStatus('No passport selected.'); setError('File exceeds the preview limit.'); return; }
    const reader = new FileReader();
    activeReader.current = reader;
    setStatus('Reading local passport…');
    setReading(true);
    reader.onload = () => {
      if (current !== generation.current) return;
      activeReader.current = null;
      setReading(false);
      try {
        setPassport(readPassport(String(reader.result), maxPreviewBytes));
        setStatus('Passport loaded locally.');
      } catch (reason) {
        setStatus('No passport selected.');
        setError(reason instanceof Error ? reason.message : 'Unable to read this file.');
      }
    };
    const failed = () => {
      if (current !== generation.current) return;
      activeReader.current = null;
      setReading(false);
      setStatus('No passport selected.');
      setError('Unable to read this file.');
    };
    reader.onerror = failed;
    try { reader.readAsText(file); } catch { failed(); }
  }

  function loadExample() {
    generation.current++;
    activeReader.current?.abort();
    activeReader.current = null;
    setReading(false);
    setPassport(null);
    setError('');
    setSample(false);
    try {
      setPassport(readPassport(JSON.stringify(examplePassport), maxPreviewBytes));
      setSample(true);
      setStatus('Synthetic example loaded locally.');
    } catch {
      setStatus('No passport selected.');
      setError('The built-in example could not be displayed.');
    }
  }

  function clear() {
    setPassport(null);
    setSample(false);
    setError('');
    setStatus('No passport selected.');
    fileInput.current?.focus();
  }

  return <>
    <div className="studio-grid passport-grid">
      <section className="panel passport-source" aria-label="Local passport viewer">
        <header className="card-header"><span className="icon-tile"><Icon name="file"/></span><span className="eyebrow">01 / SOURCE</span></header>
        <h2>Choose a release passport</h2>
        <p>Inspect your own version 1 JSON file or open an example already included in the viewer.</p>
        <div className="file-actions"><label className="file-button">Choose passport file<input ref={fileInput} aria-label="Choose passport file" type="file" accept=".json,application/json" onChange={event => { load(event.target.files?.[0]); event.target.value = ''; }}/></label>
          <button type="button" className="secondary" onClick={loadExample}>Load example</button></div>
        <p className="muted limit">Maximum {Math.round(maxPreviewBytes / 1024)} KiB · processing stays in this tab</p>
        <div className="source-status"><span className={reading ? 'status-dot reading' : 'status-dot'} aria-hidden="true"/><p role="status" aria-live="polite">{status}</p></div>
        {reading && <button type="button" className="secondary" onClick={cancel}>Cancel reading</button>}
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      <TrustPanel/>
    </div>
    {passport && <article className="panel preview result" aria-label="Passport result">
      <header className="result-header"><div><div className="eyebrow">02 / {sample ? 'SYNTHETIC EXAMPLE' : 'SELECTED PASSPORT'}</div><h3 ref={resultHeading} tabIndex={-1}>{passport.release_id}</h3></div><button type="button" className="secondary" onClick={clear}>Clear passport</button></header>
      <div className="assessment-grid">
        <section aria-label="Reported policy"><span>Reported policy</span><strong>Claimed policy decision: {passport.policy_decision}</strong></section>
        <section aria-label="Byte integrity"><span>Byte integrity</span><strong>Not checked</strong></section>
        <section aria-label="Signer trust"><span>Signer trust</span><strong>Not checked</strong></section>
      </div>
      <p className="passport-assessment">Viewer assessment: Unverified</p>
      <p className="muted">All fields below are claims from the {sample ? 'bundled example' : 'selected file'}. This viewer has not checked the passport digest, referenced file bytes or signer trust.</p>
      <dl className="passport-details">
        <div><dt>Passport status</dt><dd>{passport.status}</dd></div>
        <div><dt>Passport verification field</dt><dd>{passport.verification}</dd></div>
        <div><dt>Source revision</dt><dd><code>{passport.source_revision}</code></dd></div>
        <div><dt>Subject digest</dt><dd><code>{passport.subject_digest}</code></dd></div>
        <div><dt>Evidence digest</dt><dd><code>{passport.evidence_digest}</code></dd></div>
        <div><dt>Policy digest</dt><dd><code>{passport.policy_digest}</code></dd></div>
        <div><dt>Passport digest</dt><dd><code>{passport.report_digest}</code></dd></div>
      </dl>
      <div className="result-evidence"><h4>Evidence references</h4>
        {passport.evidence_references.length ? <table className="passport-evidence"><thead><tr><th scope="col">Path</th><th scope="col">Claimed digest</th></tr></thead><tbody>{passport.evidence_references.map(reference => <tr key={reference.path}><td><code>{reference.path}</code></td><td><code>{reference.digest}</code></td></tr>)}</tbody></table> : <p>No evidence references.</p>}
        <h4>Warnings</h4>
        {passport.warnings.length ? <ul>{passport.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul> : <p>No warnings.</p>}
      </div>
    </article>}
  </>;
}
