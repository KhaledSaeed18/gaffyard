import { z } from 'zod';

/**
 * Without this, Zod tries `new Function()` as soon as an object schema exists, to see whether it may
 * generate code. In a browser that breaks the Content-Security-Policy, even when nothing comes of it
 * (DEC-43).
 *
 * Every module here with a schema imports this file first. A `z` that is exported from here instead
 * would put all of Zod into the scripts, 57 kB after gzip.
 */
z.config({ jitless: true });
