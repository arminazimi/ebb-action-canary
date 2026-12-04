import type { RuleCheck } from "./index.js";

function sources(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (source): source is Record<string, unknown> =>
      source !== null && typeof source === "object",
  );
}

const checkArchive: RuleCheck = ({ file, rule, before }) => {
  const previous = new Set(sources(before?.sources).map(({ url }) => url));
  const issues = [];
  for (const { url, archiveUrl, archivedAt } of sources(rule.sources)) {
    if (typeof url !== "string" || previous.has(url)) continue;
    if (
      typeof archiveUrl !== "string" ||
      typeof archivedAt !== "string" ||
      /\/web\/\d{8}000000\//.test(archiveUrl)
    ) {
      issues.push({
        file,
        line: 1,
        ruleId: rule.id,
        message: `New source ${url} needs a real archiveUrl and archivedAt`,
        hint: "Use a confirmed snapshot and its capture date.",
      });
    }
  }
  return { issues };
};

export default checkArchive;
