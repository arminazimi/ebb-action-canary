import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

type Permissions = Record<string, string> | string;
type Job = { permissions?: Permissions; uses?: string; steps?: Record<string, unknown>[] };
type Workflow = { on: Record<string, unknown>; permissions: Permissions; jobs: Record<string, Job> };
type Run = { id: number; event: string; status: string; conclusion: string | null; created_at: string };

const directory = ".github/workflows";
const repository = process.argv[2];
const revision = process.argv[3];
const files = revision
  ? execFileSync("git", ["ls-tree", "--name-only", `${revision}:${directory}`], { encoding: "utf8" })
      .trim()
      .split("\n")
  : readdirSync(directory);
const observedAt = new Date();
const since = new Date(observedAt.getTime() - 90 * 86_400_000).toISOString();
const sequences = new Map<string, string[]>();
const workflows = files
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => {
    const path = `${directory}/${file}`;
    const contents = revision
      ? execFileSync("git", ["show", `${revision}:${path}`], { encoding: "utf8" })
      : readFileSync(path, "utf8");
    const workflow = parse(contents) as Workflow;
    const runs: Run[] = repository
      ? execFileSync(
          "gh",
          [
            "api",
            "--paginate",
            "-X",
            "GET",
            `repos/${repository}/actions/workflows/${file}/runs`,
            "-f",
            `created=>=${since}`,
            "-F",
            "per_page=100",
            "--jq",
            ".workflow_runs[] | {id,event,status,conclusion,created_at}",
          ],
          { encoding: "utf8" },
        )
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as Run)
      : [];
    const jobs = Object.fromEntries(
      Object.entries(workflow.jobs).map(([id, job]) => {
        const steps = job.steps ?? [];
        for (let index = 0; index < steps.length - 1; index++) {
          const key = JSON.stringify(steps.slice(index, index + 2));
          const locations = sequences.get(key) ?? [];
          locations.push(`${file}:${id}:${index + 1}`);
          sequences.set(key, locations);
        }
        return [id, { permissions: job.permissions ?? workflow.permissions, ...(job.uses && { uses: job.uses }) }];
      }),
    );
    return {
      file,
      triggers: workflow.on,
      permissions: workflow.permissions,
      jobs,
      ...(repository && {
        runs,
        noRuns: runs.length === 0,
        everyRunFailed: runs.length > 0 && runs.every((run) => run.conclusion === "failure"),
      }),
    };
  });
const duplicates = [...sequences.values()].filter((locations) => locations.length > 1);
console.log(
  JSON.stringify(
    {
      ...(repository && { repository, observedAt: observedAt.toISOString(), since }),
      ...(revision && { revision: execFileSync("git", ["rev-parse", revision], { encoding: "utf8" }).trim() }),
      workflowCount: workflows.length,
      cronCount: workflows.reduce(
        (count, workflow) =>
          count + (Array.isArray(workflow.triggers.schedule) ? workflow.triggers.schedule.length : 0),
        0,
      ),
      workflows,
      duplicates,
    },
    null,
    2,
  ),
);
