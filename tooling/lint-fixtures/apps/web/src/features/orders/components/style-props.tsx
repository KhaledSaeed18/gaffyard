import { Card } from '@astryxdesign/core/Card';
import type { CSSProperties } from 'react';

const color: CSSProperties = { color: 'red' };
const name = 'card';

export function StyleProps() {
  return (
    <>
      <Card style={color}>1</Card> {/* expect: no-style-props */}
      <Card className="card">1</Card> {/* expect: no-style-props */}
      <Card className={name}>1</Card> {/* expect: no-style-props */}
      <main style={color}>1</main> {/* expect: noInlineStyles, no-style-props, noRestrictedElements */}
    </>
  );
}
