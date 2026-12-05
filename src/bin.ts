#!/usr/bin/env node
/**
 * Small bin entry that gates on the engines.node requirement before loading the CLI.
 * Keeps stdout empty and prints a clear stderr message when Node is too old.
 */

import { readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { VERSION } from "./version.js";

export const MIN_NODE_MAJOR = 22;

export function nodeMajor(version: string = process.version): number {
  const match = /^v(\d+)/.exec(version);
  return match ? Number.parseInt(match[1]!, 10) : 0;
}

export function readEnginesNodeRequirement(): string {
  try {
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { engines?: { node?: string } };
    return pkg.engines?.node ?? `>=${MIN_NODE_MAJOR}`;
  } catch {
    return `>=${MIN_NODE_MAJOR}`;
  }
}

export function unsupportedNodeMessage(
  required: string = readEnginesNodeRequirement(),
  version: string = process.version,
): string {
  return `ebb requires Node.js ${required}. This process is running ${version}. Please upgrade Node.js and try again.\n`;
}

export function ensureNodeMeetsEngines(
  version: string = process.version,
): { ok: true } | { ok: false; message: string } {
  if (nodeMajor(version) < MIN_NODE_MAJOR) {
    return { ok: false, message: unsupportedNodeMessage(readEnginesNodeRequirement(), version) };
  }
  return { ok: true };
}

const entry = process.argv[1];
const isBinEntry =
  entry !== undefined &&
  (pathToFileURL(resolve(entry)).href === import.meta.url || ["bin.js", "ebb"].includes(basename(entry)));

if (isBinEntry) {
  const gate = ensureNodeMeetsEngines();
  if (!gate.ok) {
    process.stderr.write(gate.message);
    process.exit(1);
  }
  const args = process.argv.slice(2);
  const flag = args.length === 1 ? args[0] : undefined;
  if (flag === "--version" || flag === "-v" || flag === "version") {
    process.stdout.write(`ebb ${VERSION}\n`);
  } else if (args.length === 0 || flag === "--help" || flag === "-h" || flag === "help") {
    const { HELP_TEXT } = await import("./cli/help.js");
    process.stdout.write(HELP_TEXT);
  } else {
    const { startCli } = await import("./cli.js");
    await startCli(args);
  }
}
