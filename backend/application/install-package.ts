export interface RulePackage {
  manifest: { namespace: string; version: string; schemaVersion: number };
  checksum: string;
  entries: readonly {
    id: string;
    type: string;
    edition?: string;
    contentHash: string;
    data: unknown;
    schemaVersion: number;
  }[];
  references: readonly {
    sourceId: string;
    targetId: string;
    relationship: string;
    expectedType: string;
  }[];
}

export interface PackageStore {
  checksum(namespace: string, version: string): Promise<string | undefined>;
  install(pkg: RulePackage): Promise<void>;
}

export async function installPackage(pkg: RulePackage, store: PackageStore) {
  const { namespace, version } = pkg.manifest;
  const installed = await store.checksum(namespace, version);
  if (installed === undefined) return store.install(pkg);
  if (installed !== pkg.checksum) throw new VersionConflict();
}

export class VersionConflict extends Error {
  constructor() {
    super("Versionskonflikt bei der Paketinstallation");
  }
}
