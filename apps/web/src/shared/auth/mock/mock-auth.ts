import type { AuthPort } from '../auth-port';
import { removeDemoUser, storeDemoUser, storedDemoUser } from './demo-user-cookie';

export const mockAuth: AuthPort<{ readonly userId: string }> = {
  signIn: async ({ userId }) => {
    storeDemoUser(userId);
    // A browser that refuses a cookie does not say so.
    if (storedDemoUser() !== userId) {
      throw new Error('The browser did not keep the cookie of the session');
    }
  },
  signOut: async () => removeDemoUser(),
};
