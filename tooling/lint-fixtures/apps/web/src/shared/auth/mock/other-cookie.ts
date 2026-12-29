// Only the file next to this one may use a cookie this way.
export const store = (id: string) => {
  document.cookie = `other=${id}`; // expect: noDocumentCookie
};
export const read = () => document.cookie; // expect: no-document-cookie
