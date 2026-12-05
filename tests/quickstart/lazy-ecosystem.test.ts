import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { check } from "../../src/check.js";
import { rulesIndex } from "../../src/check-core.js";
import { configureActiveData, resolveActiveDataSync } from "../../src/data-source.js";
import { purlToEcosystems } from "../../src/data/load.js";
import { bundledRegistryMetadata } from "../../src/site-routes.js";

interface Case {
  purl: string;
  version: string;
}

test("the packaged review date equals the maximum over every registry", () => {
  assert.equal(
    resolveActiveDataSync({ pinnedVersion: "bundled" }).info.reviewedThrough,
    bundledRegistryMetadata("registry").reviewedThrough,
  );
});

test("lazy checks agree with the full registry across all project cases", () => {
  const cases = readdirSync("cases")
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => (JSON.parse(readFileSync(join("cases", name), "utf8")) as { cases: Case[] }).cases);
  const expected = new Map<Case, ReturnType<typeof check>>();
  configureActiveData({ pinnedVersion: "bundled" });
  try {
    rulesIndex();
    for (const item of cases) expected.set(item, check(item.purl, item.version));
    const groups = new Map<string, Case[]>();
    for (const item of cases) {
      const key = purlToEcosystems(item.purl).join(",");
      const group = groups.get(key);
      if (group) group.push(item);
      else groups.set(key, [item]);
    }
    for (const group of groups.values()) {
      configureActiveData({ pinnedVersion: "bundled" });
      for (const item of group)
        assert.deepEqual(check(item.purl, item.version), expected.get(item), `${item.purl}@${item.version}`);
    }
  } finally {
    configureActiveData({});
  }
});
