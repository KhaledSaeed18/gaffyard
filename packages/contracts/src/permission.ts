import './zod-setup.ts';
import { z } from 'zod';

/** `resource.action` (doc 02, section 7). A permission is added with the first endpoint that needs it. */
export const permissionSchema = z.enum([
  'location.read',
  'location.create',
  'location.update',
  'location.delete',
]);

export type Permission = z.infer<typeof permissionSchema>;
