import { type Permission, permissionSchema } from '@gaffyard/contracts/permission';

/** Until there is a sign-in (M0 PR 5), every visitor is a member of staff who may do everything. */
export const demoPermissions: readonly Permission[] = permissionSchema.options;
