import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import project from './generated/project.json';
import { validateRuntimeConfig } from './lib/runtime-config.mjs';
import { inspectJson } from './lib/preview.mjs';
import { validateEngineHealth } from './lib/engine-health.mjs';
import { Passport } from './pages/Passport';
import { BrandMark, Icon, TrustPanel } from './ui/Studio';
import './styles.css';

type Runtime = { projectId: string; apiBasePath: string; engineEnabled: false; maxPreviewBytes: number };
type Route = 'workspace' | 'passport';
const staticPages = __ATTESTARA_STATIC_PAGES__;
const staticAvailability = 'Online viewer. Verification and snapshots run in the local CLI.';
const installGuide = 'https://github.com/Parsa-Emami/Attestara/blob/main/docs/engineering/CLONE_TO_RUN.md';
const userGuide = 'https://github.com/Parsa-Emami/Attestara/blob/main/docs/release/USER_GUIDE.md';
function route(): Route { return location.hash === '#passport' ? 'passport' : 'workspace'; }

function App({ config }: { config: Runtime }) {
  const [page, setPage] = useState<Route>(route);
  const [preview, setPreview] = useState<{ name: string; bytes: number; fields: string[] } | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const generation = useRef(0);
  const [engine, setEngine] = useState<ReturnType<typeof validateEngineHealth> | null>(null);
  const [engineState, setEngineState] = useState(staticPages ? staticAvailability : 'Checking local engine…');
  useEffect(() => {
    if (staticPages) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    fetch('/api/engine/health', { cache: 'no-store', credentials: 'omit', signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Engine unavailable');
      return validateEngineHealth(await response.json());
    }).then(health => { if (!controller.signal.aborted) { setEngine(health); setEngineState('Local engine process was healthy at the last check.'); } }).catch(() => {
      if (active) { setEngine(null); setEngineState('Local engine was unavailable at the last check. Run setup/start and reload to retry.'); }
    }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, []);
  useEffect(() => {
    const onRoute = () => { setPage(route()); document.getElementById('content')?.focus(); };
    addEventListener('hashchange', onRoute);
    return () => removeEventListener('hashchange', onRoute);
  }, []);
  async function importFile(file: File | undefined) {
    if (!file || busy.current) return;
    const current = ++generation.current;
    setError(''); setPreview(null);
    if (file.size > config.maxPreviewBytes) { setError('File exceeds the preview limit.'); return; }
    busy.current = true;
    try {
      const result = inspectJson(await file.text(), config.maxPreviewBytes);
      if (current === generation.current) setPreview({ name: file.name, fields: result.fields, bytes: result.bytes });
    } catch (reason) {
      if (current === generation.current) setError(reason instanceof Error ? reason.message : 'Unable to read this file.');
    } finally { busy.current = false; }
  }
  return <div className="app">
    <a className="skip" href="#content" onClick={event => { event.preventDefault(); document.getElementById('content')?.focus(); }}>Skip to content</a>
    <header className="site-header"><div className="shell topbar">
      <a className="brand" href="#workspace" aria-label="Attestara"><BrandMark/><span>{project.name}<small>RELEASE EVIDENCE STUDIO</small></span></a>
      <nav aria-label="Main"><a href="#workspace" aria-current={page === 'workspace' ? 'page' : undefined}>Workspace</a><a href="#passport" aria-current={page === 'passport' ? 'page' : undefined}>Passport</a></nav>
      <span className="badge"><i aria-hidden="true"/>{staticPages ? 'Online viewer' : 'Local application'}</span>
    </div></header>
    <main className="shell" id="content" tabIndex={-1}>
      <section className={page === 'passport' ? 'hero hero-compact' : 'hero'} aria-labelledby="page-title">
        <div className="hero-copy"><div className="eyebrow"><span className="signal" aria-hidden="true"/>{page === 'workspace' ? 'EVIDENCE WORKSPACE' : 'PASSPORT INSPECTOR'}</div>
          <h1 id="page-title">{page === 'workspace' ? <>Follow the evidence<br/> <span>to release.</span></> : 'Inspect a release passport.'}</h1>
          <p className="intro">{page === 'workspace' ? 'Read release passports and preview JSON without uploading your files. Use the local CLI to check bytes, policy, and signer trust.' : 'Open a release passport to read its reported decision and evidence claims. This viewer does not certify them.'}</p>
          {page === 'workspace' && <div className="hero-actions"><a className="action primary" href="#passport">Open passport viewer <Icon name="arrow"/></a><a className="action secondary" href={installGuide} target="_blank" rel="noreferrer">Set up the local CLI</a></div>}
        </div>
        {page === 'workspace' ? <div className="hero-art" aria-hidden="true"><span className="orbit orbit-a"/><span className="orbit orbit-b"/><span className="orbit orbit-c"/><span className="art-center"><BrandMark/></span><span className="art-label art-local">LOCAL BY DESIGN</span><span className="art-label art-sha">CLAIMS / EVIDENCE / TRUST</span></div> : <div className="hero-private"><span className="icon-tile"><Icon name="lock"/></span><div><strong>Files stay in this tab</strong><span>No automatic uploads</span></div></div>}
      </section>
      {page === 'workspace' ? <div className="studio-grid">
        <section className="panel json-panel" aria-labelledby="json-heading">
          <header className="card-header"><span className="icon-tile"><Icon name="code"/></span><span className="eyebrow">01 / LOCAL FILE PREVIEW</span></header>
          <h2 id="json-heading">Inspect a JSON document</h2>
          <p>Read top-level fields and file size. No upload, no storage, no domain verification.</p>
          <label className="file-button">Choose JSON file<input aria-label="Choose JSON file" type="file" accept=".json,application/json" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = ''; }}/></label>
          <p className="muted limit">Maximum {Math.round(config.maxPreviewBytes / 1024)} KiB · structure only</p>
          {error && <p role="alert" className="error">{error}</p>}
          {preview && <div className="preview" role="status"><h3>{preview.name}</h3><p>{preview.bytes} bytes · {preview.fields.length} top-level fields</p><ul className="field-list">{preview.fields.slice(0, 30).map(field => <li key={field}><code>{field}</code></li>)}</ul><p className="muted">JSON structure checked. Domain validation requires the engine.</p><button className="secondary" onClick={() => { generation.current++; setPreview(null); }}>Clear preview</button></div>}
        </section>
        <TrustPanel/>
      </div> : <Passport maxPreviewBytes={config.maxPreviewBytes}/>}
      <section className="notice" aria-label="Availability" aria-live="polite"><span className="icon-tile"><Icon name="terminal"/></span><div><strong>Local verification engine</strong><p>{engineState}{engine && ` Engine ${engine.version} · ${engine.goVersion}.`} The browser displays files; use the CLI for evaluation and verification.</p></div><a className="text-link" href={installGuide} target="_blank" rel="noreferrer">CLI setup <Icon name="arrow"/></a></section>
    </main>
    <footer className="site-footer"><div className="shell footer-inner">
      <div><span className="brand"><BrandMark/>{project.name}</span><p>Local file viewing. No telemetry or automatic uploads.</p></div>
      <div className="footer-links"><a href={staticPages ? `${import.meta.env.BASE_URL}guide/` : userGuide}>User guide</a>{staticPages && <a href={`${import.meta.env.BASE_URL}example-passport.json`} download>Download an example passport</a>}</div>
      {staticPages && <a className="build-link" href={`${import.meta.env.BASE_URL}version.json`} aria-label="Viewer build metadata">Viewer build <code>{__ATTESTARA_VIEWER_BUILD__}</code></a>}
    </div></footer>
  </div>;
}

const root = createRoot(document.getElementById('root')!);
fetch(`${import.meta.env.BASE_URL}runtime-config.json`, { cache: 'no-store', credentials: 'omit' }).then(async response => {
  if (!response.ok) throw new Error('Workspace configuration is unavailable.');
  return validateRuntimeConfig(await response.json(), project.slug) as Runtime;
}).then(config => root.render(<StrictMode><App config={config}/></StrictMode>)).catch(() => {
  root.render(<main className="startup-error"><h1>Workspace unavailable</h1><p>The workspace configuration could not be loaded. Reload the page or contact the operator.</p></main>);
});
