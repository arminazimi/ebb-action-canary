import type { DraftDiff } from "../importers/diff.js";

export const policy = {
  version: 1,
  budget: {
    added: { count: 10, share: 0.05 },
    changed: { count: 5, share: 0.03 },
    removed: { count: 2, share: 0.01 },
  },
  publisherPackages: 5,
  eventShare: 0.2,
  failedRuns: 3,
  cleanDryRuns: 2,
} as const;

export const changeKinds = ["added", "changed", "removed"] as const;

export function limitFor(kind: (typeof changeKinds)[number], size: number): number {
  const { count, share } = policy.budget[kind];
  // Small registries can still make progress one rule at a time.
  return Math.min(count, Math.max(1, Math.floor(size * share)));
}

export function budget(diff: DraftDiff, registrySize: number) {
  const sorted = <T extends { id: string }>(rules: T[], kind: (typeof changeKinds)[number]) =>
    [...rules].sort((a, b) => a.id.localeCompare(b.id, "en")).slice(0, limitFor(kind, registrySize));
  const batch = {
    added: sorted(diff.added, "added"),
    changed: sorted(diff.changed, "changed"),
    removed: sorted(diff.removed, "removed"),
  };
  return {
    batch,
    carried: Object.fromEntries(changeKinds.map((kind) => [kind, diff[kind].length - batch[kind].length])),
  };
}
