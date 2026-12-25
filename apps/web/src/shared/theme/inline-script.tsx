'use client';

import { modeAttributes, storedMode } from './color-mode';

/**
 * Runs in `<head>`, before the first paint, and gives `<html>` the attributes of the stored mode. The
 * static HTML has those of the tenant's default mode, so without a choice there is nothing to do.
 * The text is the same on every page, so one hash covers it in a Content-Security-Policy.
 */
const script = `(function(){try{var m=${storedMode}.exec(document.cookie);if(m)${JSON.stringify(modeAttributes)}.forEach(function(a){var r=document.documentElement;if(m[1]==="system")r.removeAttribute(a);else r.setAttribute(a,m[1])})}catch(e){}})()`;

/**
 * The one inline script of the project, from the Next.js guide "How to prevent flash before
 * hydration". It takes no props, so nothing else can be run through it (DEC-35). The browser runs it
 * while it parses the HTML; rendered by React in the browser it is inert, because React reports a
 * script that it cannot run.
 */
export function InlineScript() {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
