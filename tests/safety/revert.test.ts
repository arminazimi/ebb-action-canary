import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const script = resolve("dist/tools/safety/revert.js");

test("rolls back a bad data commit in a Git repository and rejects code changes", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "ebb-data-rollback-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const revert = (...args: string[]) =>
    execFileSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" }).trim();
  const data = join(cwd, "registry", "fixture.json");
  try {
    git("init", "--initial-branch=main");
    git("config", "user.name", "Ebb Fixture");
    git("config", "user.email", "fixture@example.test");
    await mkdir(join(cwd, "registry"));
    await writeFile(data, '{"supported": true}\n');
    git("add", ".");
    git("commit", "-m", "Record good registry");
    const base = git("rev-parse", "HEAD");
    await writeFile(data, '{"supported": false}\n');
    git("commit", "-am", "Break fixture data", "-m", "Ebb-Importer: fixture");
    const bad = git("rev-parse", "HEAD");
    assert.equal(revert("target", base, bad), bad);
    git("switch", "-c", "rollback");
    revert("create", bad);
    const repaired = git("rev-parse", "HEAD");
    assert.equal(await readFile(data, "utf8"), '{"supported": true}\n');
    assert.match(git("log", "-1", "--format=%B"), /Ebb-Importer: fixture/u);
    git("switch", "main");
    git("merge", "--ff-only", "rollback");
    assert.equal(revert("target", bad, repaired), "", "a rollback cannot trigger another rollback");

    await writeFile(data, '{"supported": false}\n');
    await writeFile(join(cwd, "app.js"), "export const version = 1;\n");
    git("add", ".");
    git("commit", "-m", "Change code and data");
    const mixed = git("rev-parse", "HEAD");
    assert.equal(revert("target", repaired, mixed), "");
    assert.notEqual(spawnSync(process.execPath, [script, "create", mixed], { cwd }).status, 0);
    assert.equal(git("rev-parse", "HEAD"), mixed);
  } finally {
    await rm(cwd, { force: true, recursive: true });
  }
});
