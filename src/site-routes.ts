import { EbbError } from "./errors.js";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUNDLED_ECOSYSTEMS } from "./data/ecosystems.js";
import { addEcosystemOwners, type EcosystemOwners } from "./registry-owners.js";
import { findPackageFileSync } from "./package-files.js";

export function deriveRuleSlug(ruleId: string): string {
  return ruleId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface PackedRoutes {
  baseline: string;
  excluded: string[];
  additional: string[];
  overrides: Record<string, string>;
  catalogue?: string;
}

/** Derive package metadata without looking at an active cache or external loader. */
export function bundledRegistryMetadata(directory: string): {
  ids: string[];
  reviewedThrough: string;
  owners: EcosystemOwners;
} {
  const ids = new Set<string>();
  let reviewedThrough = "";
  const owners: EcosystemOwners = Object.create(null) as EcosystemOwners;
  for (const ecosystem of BUNDLED_ECOSYSTEMS) {
    const data = JSON.parse(readFileSync(join(directory, ecosystem + ".json"), "utf8")) as {
      rules: { id: string; provenance?: { reviewedAt?: string } }[];
    };
    addEcosystemOwners(owners, ecosystem, data);
    for (const { id, provenance } of data.rules) {
      ids.add(id);
      const review = provenance?.reviewedAt;
      if (review && review > reviewedThrough) reviewedThrough = review;
    }
  }
  return { ids: [...ids].sort(), reviewedThrough, owners };
}

export function bundledRouteIds(directory: string): string[] {
  return bundledRegistryMetadata(directory).ids;
}

export function unpackSignedCatalogue(source: string): Map<string, string> {
  const routes = new Map<string, string>();
  for (const line of source.split("\n")) {
    const [prefix, ...entries] = line.split(" ");
    for (const entry of entries) {
      const [suffix, slug] = entry.split(":");
      const id = prefix ? `${prefix}.${suffix}` : suffix!;
      routes.set(id, slug ?? deriveRuleSlug(id));
    }
  }
  return routes;
}

export const routeIdsDigest = (ids: readonly string[]) => createHash("sha256").update(ids.join("\n")).digest("hex");

export function unpackRuleRoutes(packed: PackedRoutes, baseline: readonly string[]): Map<string, string> {
  if (routeIdsDigest(baseline) !== packed.baseline)
    throw new EbbError("internal", "Ebb's bundled rule route catalogue does not match its dictionary.");
  const excluded = new Set(packed.excluded);
  return new Map(
    [...baseline.filter((id) => !excluded.has(id)), ...packed.additional].map((id) => [
      id,
      Object.hasOwn(packed.overrides, id) ? packed.overrides[id]! : deriveRuleSlug(id),
    ]),
  );
}

let slugs: Map<string, string> | undefined;

/** A public evidence page for IDs present in the signed site snapshot. */
export function canonicalRuleUrl(ruleId: string): string | undefined {
  if (!slugs) {
    const packed = JSON.parse(
      readFileSync(new URL("./public-rule-routes.json", import.meta.url), "utf8"),
    ) as PackedRoutes;
    slugs =
      packed.catalogue === undefined
        ? unpackRuleRoutes(packed, bundledRouteIds(findPackageFileSync("registry", import.meta.url)))
        : unpackSignedCatalogue(packed.catalogue);
  }
  const slug = slugs.get(ruleId);
  return slug === undefined ? undefined : `https://velella.sh/ebb/rules/${slug}/`;
}
