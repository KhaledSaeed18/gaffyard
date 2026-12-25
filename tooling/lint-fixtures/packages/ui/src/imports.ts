import { Button } from '@astryxdesign/core'; // expect: noRestrictedImports
import { Text } from '@astryxdesign/core/Text';
import './button.css'; // expect: no-css-import

export const used = [Button, Text];
