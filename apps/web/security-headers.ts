/**
 * Report-Only until the choice between a strict `script-src` and static pages is made (DEC-30):
 * Next.js puts inline scripts and styles into static HTML, which cannot carry a nonce.
 */
const contentSecurityPolicy = {
  'default-src': ["'self'"],
  // React needs `eval` for its error overlay in development, and only there.
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    ...(process.env.NODE_ENV === 'development' ? ["'unsafe-eval'"] : []),
  ],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'worker-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
};

/**
 * Sent with every response. `Strict-Transport-Security` is left to the host: it would also bind each
 * tenant's subdomains and custom domain to HTTPS, which only the owner of a domain can decide.
 */
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // The camera scans equipment labels at check-out and return.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy-Report-Only',
    value: Object.entries(contentSecurityPolicy)
      .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
      .join('; '),
  },
];
