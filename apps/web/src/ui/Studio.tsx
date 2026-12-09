type IconName = 'arrow' | 'file' | 'lock' | 'terminal' | 'layers' | 'key' | 'code';

// Trusted UI icons are CSS masks, never HTML/SVG nodes in the document preview.
export function Icon({ name }: { name: IconName }) {
  return <span className={`glyph glyph-${name}`} aria-hidden="true"/>;
}

export function BrandMark() {
  return <span className="mark" aria-hidden="true"><span className="glyph glyph-mark"/></span>;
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
