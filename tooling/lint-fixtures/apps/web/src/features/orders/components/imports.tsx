import { Button } from '@astryxdesign/core'; // expect: noRestrictedImports
import type { ButtonProps } from '@astryxdesign/core'; // expect: noRestrictedImports
import './orders.css'; // expect: no-css-import
import styles from './orders.module.css'; // expect: no-css-import
import { apiClient } from '@/shared/api/api-client'; // expect: noRestrictedImports
import { apiClient as relativeClient } from '../../../shared/api/api-client'; // expect: noRestrictedImports
import { ordersQuery } from '../api/orders';

export const lazyCore = import('@astryxdesign/core'); // expect: noRestrictedImports
export const lazySheet = import('./orders.css'); // expect: no-css-import
export const used = [Button, styles, apiClient, relativeClient, ordersQuery];
export type Used = ButtonProps;
