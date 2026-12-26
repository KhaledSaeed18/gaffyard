import NextForm from 'next/form'; // expect: noRestrictedImports
import { createElement } from 'react';

export const lazyForm = import('next/form'); // expect: noRestrictedImports

export function RawForm() {
  return (
    <>
      <NextForm action="">1</NextForm>
      <form /> {/* expect: no-raw-form */}
      {/* Also with the method: before React has started, a visitor could still send it. */}
      <form method="post">1</form> {/* expect: no-raw-form */}
      {createElement('form', { method: 'post' }, '1')} {/* expect: no-raw-form */}
    </>
  );
}
