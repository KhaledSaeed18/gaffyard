import { Button } from '@astryxdesign/core'; // expect: noRestrictedImports

// Allowed: this is the one `fetch` wrapper.
export const apiClient = () => [Button, fetch('/orders')];
