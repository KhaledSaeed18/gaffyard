// Allowed: the mock API runs in the page and reads the session there.
export const store = (id: string) => {
  document.cookie = `gy-demo-user=${id}`;
};
export const read = () => document.cookie;
