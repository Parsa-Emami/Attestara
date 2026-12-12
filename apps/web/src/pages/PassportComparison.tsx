import { useEffect, useRef, type ReactNode } from 'react';
import type { PassportData, usePassportReader } from '../lib/usePassportReader';
import { comparePassports, comparisonSummary, fieldLabels } from '../lib/passportComparison';
import otherExample from '../../../../tests/fixtures/attestara/C21/positive.json';

type Props = {
  first: PassportData;
  sample: boolean;
  second: ReturnType<typeof usePassportReader>;
};

export function PassportComparison({ first, sample, second }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { passport, phase, error } = second;
  const reading = phase === 'reading';

  return <section className="comparison" aria-label="Passport comparison">
    <div className="comparison-toolbar">
      <h4>Compare passports</h4>
      <div className="file-actions">
        <label className="file-button">{passport ? 'Replace second passport' : 'Choose second passport'}
          <input ref={input} type="file" accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) second.load(file);
            event.currentTarget.value = '';
          }}/>
        </label>
        {sample && !passport && <button className="secondary" onClick={() => second.loadExample(otherExample)}>Compare examples</button>}
        {reading && <button className="secondary" onClick={() => { second.cancel(); input.current?.focus(); }}>Cancel comparison</button>}
        {(passport || error) && <button className="secondary" onClick={() => { second.clear(); input.current?.focus(); }}>Clear comparison</button>}
      </div>
    </div>
    {reading && <p role="status">Reading second passport…</p>}
    {phase === 'cancelled' && <p role="status">Comparison cancelled.</p>}
    {error && <p role="alert" className="error">Second passport: {error}</p>}
    {passport && <ComparisonResult first={first} second={passport} firstExample={sample} secondExample={second.sample}/>}
  </section>;
}

function downloadSummary(first: PassportData, second: PassportData) {
  const json = JSON.stringify(comparisonSummary(first, second), null, 2) + '\n';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  link.download = 'attestara-comparison.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function ComparisonResult({ first, second, firstExample, secondExample }: {
  first: PassportData;
  second: PassportData;
  firstExample: boolean;
  secondExample: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [second]);
  const diff = comparePassports(first, second);
  return <div className="comparison-result">
    <h4 tabIndex={-1} ref={heading}>{diff.count === 0 ? 'No changes' : diff.count === 1 ? '1 change' : `${diff.count} changes`}</h4>
    <p>Both passports are unverified. Changes from A to B alone cannot prove tampering or tell you which passport to trust.</p>
    <div className="comparison-sources">
      <Source side="A" passport={first} sample={firstExample}/>
      <Source side="B" passport={second} sample={secondExample}/>
    </div>
    <div className="comparison-export">
      <button className="secondary" onClick={() => downloadSummary(first, second)}>Export JSON summary</button>
      <p className="muted">Includes changed digests and reported states. Omits release IDs, revisions, paths and warning text.</p>
    </div>
    {diff.count === 0 && <p>All version 1 claims match, including evidence references and warnings.</p>}
    {diff.changedFields.map(field => <Change key={field} label={fieldLabels[field]}
      a={<Value text={first[field]}/>} b={<Value text={second[field]}/>}/>)}
    {diff.warningsChanged && <Change label="Warnings" a={<Warnings list={first.warnings}/>} b={<Warnings list={second.warnings}/>}/>}
    {diff.evidence.length > 0 && <h5>Evidence references</h5>}
    {diff.evidence.map(({ path, change, a, b }) => <Change key={path}
      label={<><span className={`change-kind ${change}`}>{change}</span> <code>{path}</code></>}
      a={a && <Value text={a}/>} b={b && <Value text={b}/>}/>)}
  </div>;
}

function Value({ text }: { text: string }) {
  // Give long hashes a natural break halfway through the hex digits.
  return text.startsWith('sha256:')
    ? <code>{text.slice(0, 39)}<wbr/>{text.slice(39)}</code>
    : <code>{text}</code>;
}

function Source({ side, passport, sample }: { side: string; passport: PassportData; sample: boolean }) {
  const count = passport.evidence_references.length;
  return <div>
    <span className="eyebrow">{side} / {sample ? 'SYNTHETIC EXAMPLE' : 'LOCAL FILE'}</span>
    <strong>{passport.release_id}</strong>
    <span>Reported policy · {passport.policy_decision} · {count} evidence {count === 1 ? 'reference' : 'references'}</span>
  </div>;
}

function Change({ label, a, b }: { label: ReactNode; a: ReactNode; b: ReactNode }) {
  return <div className="change-row">
    <h5>{label}</h5>
    <div className="change-pair">
      <div><span className="side">A</span>{a ?? <span className="muted">Absent</span>}</div>
      <div><span className="side">B</span>{b ?? <span className="muted">Absent</span>}</div>
    </div>
  </div>;
}

function Warnings({ list }: { list: string[] }) {
  return list.length ? <ol>{list.map((text, i) => <li key={i}>{text}</li>)}</ol> : <span className="muted">None</span>;
}
