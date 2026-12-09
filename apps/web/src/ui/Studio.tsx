import type { ReactNode } from 'react';

type IconName = 'arrow' | 'file' | 'lock' | 'terminal' | 'layers' | 'key' | 'code';
const icons: Record<IconName, ReactNode> = {
  arrow: <><path d="M5 12h13m-6-6 6 6-6 6"/></>,
  file: <><path d="M7 3h6l4 4v14H7z"/><path d="M13 3v5h4M10 13h4m-4 4h4"/></>,
  lock: <><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2"/></>,
  terminal: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/></>,
  key: <><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8m-3 3 3 3m-5-1 2 2"/></>,
  code: <><path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-14-4 16"/></>,
};

export function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

export function BrandMark() {
  return <span className="mark" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 32 32" fill="none">
    <path d="m16 3 11 6v13l-11 7-11-7V9z" stroke="currentColor" strokeWidth="1.35" />
    <path d="m11 17 3.2 3.2 7-8.4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
  </svg></span>;
}

export function TrustPanel() {
  return <aside className="trust-panel panel" aria-labelledby="trust-heading">
    <header className="card-header"><span className="icon-tile"><Icon name="layers"/></span><span className="eyebrow">Three separate questions</span></header>
    <h2 id="trust-heading">Read the claims.<br/>Keep trust separate.</h2>
    <dl className="trust-list">
      <div><dt><Icon name="file"/>Reported policy</dt><dd>What the selected passport says.</dd></div>
      <div><dt><Icon name="layers"/>Byte integrity</dt><dd>Not checked by this viewer.</dd></div>
      <div><dt><Icon name="key"/>Signer trust</dt><dd>Not checked by this viewer.</dd></div>
    </dl>
  </aside>;
}
