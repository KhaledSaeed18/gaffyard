import { createElement } from 'react';

export function RawForm() {
  return (
    <>
      <form /> {/* expect: no-raw-form */}
      {/* Also with the method: before React has started, a visitor could still send it. */}
      <form method="post">1</form> {/* expect: no-raw-form */}
      {createElement('form', { method: 'post' }, '1')} {/* expect: no-raw-form */}
    </>
  );
}
