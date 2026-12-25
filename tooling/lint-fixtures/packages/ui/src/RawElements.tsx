import type { CSSProperties } from 'react';

const color: CSSProperties = { color: 'red' };

export function RawElements() {
  return (
    <>
      <div /> {/* expect: noRestrictedElements */}
      <main style={color} /> {/* expect: noInlineStyles, no-style-props */}
      <main className="card" /> {/* expect: no-style-props */}
    </>
  );
}
