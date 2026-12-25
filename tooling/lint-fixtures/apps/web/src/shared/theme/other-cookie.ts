// Only the file next to this one may write a cookie this way.
export const store = (mode: string) => {
  document.cookie = `other=${mode}`; // expect: noDocumentCookie
};
