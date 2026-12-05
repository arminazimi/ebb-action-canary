import { writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  bundledRegistryMetadata,
  deriveRuleSlug,
  routeIdsDigest,
  unpackSignedCatalogue,
  type PackedRoutes,
} from "../../src/site-routes.js";
import { publicRuleRoutes } from "./public-rule-routes.js";

export { unpackSignedCatalogue };

export function packRuleRoutes(routes: ReadonlyMap<string, string>, baseline: readonly string[]): PackedRoutes {
  const bundled = new Set(baseline);
  return {
    baseline: routeIdsDigest(baseline),
    excluded: baseline.filter((id) => !routes.has(id)),
    additional: [...routes.keys()].filter((id) => !bundled.has(id)).sort(),
    overrides: Object.fromEntries([...routes].filter(([id, slug]) => deriveRuleSlug(id) !== slug)),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { ids, reviewedThrough, owners } = bundledRegistryMetadata(
    fileURLToPath(new URL("../../../registry", import.meta.url)),
  );
  const packed = { ...packRuleRoutes(unpackSignedCatalogue(publicRuleRoutes), ids), catalogue: publicRuleRoutes };
  await writeFile(
    new URL("../../src/registry-metadata.json", import.meta.url),
    JSON.stringify({ reviewedThrough, owners }) + "\n",
  );
  await writeFile(new URL("../../src/public-rule-routes.json", import.meta.url), JSON.stringify(packed) + "\n");
}
