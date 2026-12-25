import { Card } from '@astryxdesign/core/Card';
import type { CSSProperties } from 'react';

const color: CSSProperties = { color: 'red' };
const name = 'card';

export function StyleProps() {
  return (
    <>
      <Card style={color}>text</Card> {/* expect: no-style-props */}
      <Card className="card">text</Card> {/* expect: no-style-props */}
      <Card className={name}>text</Card> {/* expect: no-style-props */}
      <main style={color}>text</main> {/* expect: noInlineStyles, no-style-props, noRestrictedElements */}
    </>
  );
}
