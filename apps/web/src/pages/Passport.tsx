import { useEffect, useRef } from 'react';
import { usePassportReader, type PassportData } from '../lib/usePassportReader';
import examplePassport from '../../../../tests/fixtures/attestara/C19/expected.json';
import { Icon, TrustPanel } from '../ui/Studio';
import { PassportComparison } from './PassportComparison';

export function Passport({ maxPreviewBytes }: { maxPreviewBytes: number }) {
  const first = usePassportReader(maxPreviewBytes);
  const second = usePassportReader(maxPreviewBytes);
  const { passport, sample, phase, error } = first;
  const reading = phase === 'reading';
  const status = {
    empty: 'No passport selected.',
    reading: 'Reading local passport…',
    cancelled: 'File reading cancelled.',
    loaded: sample ? 'Synthetic example loaded locally.' : 'Passport loaded locally.',
  }[phase];
  const fileInput = useRef<HTMLInputElement | null>(null);
  const resultHeading = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => { if (passport) resultHeading.current?.focus(); }, [passport]);

  function clear() {
    second.clear();
    first.clear();
    fileInput.current?.focus();
  }

  function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    second.clear();
    first.load(file);
    input.value = '';
  }

  function loadExample() {
    second.clear();
    first.loadExample(examplePassport);
  }

  return <>
    <div className="studio-grid passport-grid">
      <section className="panel passport-source" aria-label="Local passport viewer">
        <header className="card-header"><span className="icon-tile"><Icon name="file"/></span><span className="eyebrow">01 / SOURCE</span></header>
        <h2>Choose a release passport</h2>
        <p>Open a version 1 JSON file or load an example. Then choose a second passport to compare their claims.</p>
        <div className="file-actions"><label className="file-button">Choose passport file<input ref={fileInput} aria-label="Choose passport file" type="file" accept=".json,application/json" onChange={event => { choose(event.currentTarget); }}/></label>
          <button type="button" className="secondary" onClick={loadExample}>Load example</button></div>
        <p className="muted limit">Maximum {Math.round(maxPreviewBytes / 1024)} KiB · processing stays in this tab</p>
        <div className="source-status"><span className={reading ? 'status-dot reading' : 'status-dot'} aria-hidden="true"/><p role="status" aria-live="polite">{status}</p></div>
        {reading && <button type="button" className="secondary" onClick={first.cancel}>Cancel reading</button>}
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
      <p className="muted">This viewer displays reported claims. It has not checked passport digests, referenced file bytes or signer trust.</p>
      <PassportComparison first={passport} sample={sample} second={second}/>
      {second.passport
        ? <details className="original-passport"><summary>View first passport details</summary><PassportDetails passport={passport}/></details>
        : <PassportDetails passport={passport}/>}
    </article>}
  </>;
}

function PassportDetails({ passport }: { passport: PassportData }) {
  return <>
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
  </>;
}
