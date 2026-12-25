export function writeHtml(element: Element, html: string) {
  element.innerHTML = html; // expect: no-raw-html
  element.outerHTML = html; // expect: no-raw-html
  element.innerHTML += html; // expect: no-raw-html
  element['innerHTML'] = html; // expect: no-raw-html
  document.body.innerHTML = html; // expect: no-raw-html
  element.insertAdjacentHTML('beforeend', html); // expect: no-raw-html
  document.write(html); // expect: no-raw-html
  // Allowed: reading it, and text.
  element.textContent = html;
  return element.innerHTML;
}
