/** Stand-in for the tenant record that the API would return. */
const tenants: Record<string, { accent: string | null }> = {
  acme: { accent: "#5b3cc4" },
  bolt: { accent: "#0f766e" },
  plain: { accent: null },
  late: { accent: "#7c2d12" },
};

/** Prerendered at build time; "late" is left out to show a tenant created after the build. */
export const builtTenants = ["acme", "bolt", "plain"];

export function findTenant(id: string) {
  return Object.hasOwn(tenants, id) ? tenants[id] : null;
}

export function tenantFromHost(host: string | null): string {
  const label = (host ?? "").split(":")[0]?.split(".")[0] ?? "";
  return findTenant(label) === null ? "plain" : label;
}
