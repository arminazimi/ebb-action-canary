import { purlIdentity } from "../purl.js";

export type EcosystemOwners = Record<string, string[]>;

/** Record every owning registry, including imports that use another ecosystem's PURL type. */
export function addEcosystemOwners(owners: EcosystemOwners, ecosystem: string, registry: unknown): void {
  if (typeof registry !== "object" || registry === null || !("rules" in registry) || !Array.isArray(registry.rules))
    return;
  for (const rule of registry.rules as { purl?: string }[]) {
    if (typeof rule?.purl !== "string") continue;
    const identity = purlIdentity(rule.purl);
    const previous = owners[identity];
    if (!previous) owners[identity] = [ecosystem];
    else if (!previous.includes(ecosystem)) previous.push(ecosystem);
  }
}
