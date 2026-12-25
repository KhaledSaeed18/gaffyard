// Fails the build of client code that imports this file, directly or through another module.
import 'server-only';
import { z } from 'zod';
import { parseServerEnv } from './env.schema';

export const serverEnv = {
  ...parseServerEnv(process.env),
  /** The installed version of `@astryxdesign/core`. `next.config.ts` sets it, not the environment. */
  ASTRYX_VERSION: z.string().min(1).parse(process.env.ASTRYX_VERSION),
};
