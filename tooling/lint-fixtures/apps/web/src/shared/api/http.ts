// Only the API client itself may use the network, not the rest of its folder.
export const http = () => fetch('/orders'); // expect: noRestrictedGlobals
export const other = () => window.fetch('/orders'); // expect: no-global-fetch
