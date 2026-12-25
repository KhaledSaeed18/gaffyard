// Fails the build of client code that imports this file, directly or through another module.
import 'server-only';
import { parseServerEnv } from './env.schema';

export const serverEnv = parseServerEnv(process.env);
