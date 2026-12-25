import { Button } from '@astryxdesign/core'; // expect: noRestrictedImports
import type { ButtonProps } from '@astryxdesign/core'; // expect: noRestrictedImports
import './orders.css'; // expect: no-css-import
import styles from './orders.module.css'; // expect: no-css-import

export const lazyCore = import('@astryxdesign/core'); // expect: noRestrictedImports
export const lazySheet = import('./orders.css'); // expect: no-css-import
export const used = [Button, styles];
export type Used = ButtonProps;
