declare module '*.css';

interface ImportMeta {
  /** Of Vite, which is not a dependency of this package. */
  glob<Module>(
    pattern: string,
    options: { readonly eager: true; readonly import: string },
  ): Readonly<Record<string, Module>>;
}
