/**
 * What the app needs from a sign-in service in the browser (doc 03, section 7). What a person signs in
 * with depends on the service, so the form on the sign-in page changes together with the adapter (M8).
 */
export interface AuthPort<Credentials> {
  /** Fails when there is no session afterwards. */
  readonly signIn: (credentials: Credentials) => Promise<void>;
  readonly signOut: () => Promise<void>;
}
