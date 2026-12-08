import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { changedFiles, git } from "./git.js";

const sha = /^[a-f0-9]{40}$/u;
const dataFile = /^(?:registry|metrics)\/.+/u;

export function dataCommit(commit: string): string | undefined {
  if (!sha.test(commit)) return undefined;
  const [head, parent, ...other] = git(["rev-list", "--parents", "-n", "1", commit]).trim().split(" ");
  if (head !== commit || !parent || other.length) return undefined;
  const paths = changedFiles(parent, commit);
  return paths.some((path) => path.startsWith("registry/")) && paths.every((path) => dataFile.test(path))
    ? parent
    : undefined;
}

export function trailer(commit: string, key: string): string | undefined {
  return git(["show", "-s", `--format=%(trailers:key=${key},valueonly,unfold)`, commit]).trim() || undefined;
}

function treeEntries(ref: string, paths: string[]) {
  return git(["ls-tree", "-r", "-z", ref, "--", ...paths.map((path) => `:(literal)${path}`)]);
}

/** A rollback can restore only the original bytes, and never an intervening change to those files. */
export function restoredBase(base: string, head = "HEAD"): string | undefined {
  const [, firstParent, secondParent] = git(["rev-list", "--parents", "-n", "1", head]).trim().split(" ");
  const target =
    trailer(head, "Ebb-Data-Rollback") ??
    (firstParent === base && secondParent ? trailer(secondParent, "Ebb-Data-Rollback") : undefined);
  const parent = target && dataCommit(target);
  if (!target || !parent) return undefined;
  if (spawnSync("git", ["merge-base", "--is-ancestor", target, base]).status !== 0) return undefined;
  const paths = changedFiles(parent, target);
  if (!paths.length || treeEntries(base, paths) !== treeEntries(target, paths)) return undefined;
  if (treeEntries(head, paths) !== treeEntries(parent, paths)) return undefined;
  if (changedFiles(base, head).some((path) => !paths.includes(path))) return undefined;
  return parent;
}

export function revertTarget(base: string, head: string): string | undefined {
  if (!sha.test(base) || !sha.test(head)) return undefined;
  // A push with multiple commits needs attribution before any automatic revert.
  return dataCommit(head) === base && !restoredBase(base, head) ? head : undefined;
}

export function createRevert(target: string) {
  const parent = dataCommit(target);
  const base = git(["rev-parse", "HEAD"]).trim();
  if (!parent || spawnSync("git", ["merge-base", "--is-ancestor", target, base]).status !== 0)
    throw new Error("Rollback requires an ancestor that changes only data.");
  const paths = changedFiles(parent, target);
  if (treeEntries(base, paths) !== treeEntries(target, paths))
    throw new Error("A later commit changed the affected data files.");
  git(["revert", "--no-commit", target]);
  const importer = trailer(target, "Ebb-Importer");
  git([
    "commit",
    "-m",
    `Revert registry data from ${target.slice(0, 12)}`,
    "-m",
    `Ebb-Data-Rollback: ${target}${importer && /^[a-z0-9-]+$/u.test(importer) ? `\nEbb-Importer: ${importer}` : ""}`,
  ]);
  if (restoredBase(base) !== parent) throw new Error("Rollback did not restore the original data.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, base, head] = process.argv.slice(2);
  if (mode === "target" && base && head) console.log(revertTarget(base, head) ?? "");
  else if (mode === "create" && base) createRevert(base);
  else throw new Error("Usage: revert target <base> <head> | revert create <target>");
}
