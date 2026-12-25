import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

const script = path.join(import.meta.dirname, "branch-rules.sh");
const NEW = "0".repeat(40);
const SHA = "a".repeat(40);

function allowed(args: string[], input = "") {
  return spawnSync("sh", [script, ...args], { input }).status === 0;
}

describe("commit", () => {
  it.each([
    "feature/12-tables",
    "fix/undo",
    "chore/sync-main",
    "release/1.2.0",
    "hotfix/crash",
    "",
  ])("allows %j", (branch) => {
    expect(allowed(["commit", branch])).toBe(true);
  });

  it.each(["main", "dev", "tables", "feat/tables", "feature/", "Feature/Tables", "release/next"])(
    "blocks %j",
    (branch) => {
      expect(allowed(["commit", branch])).toBe(false);
    },
  );
});

describe("push", () => {
  const ref = (name: string, remoteSha: string) => `refs/heads/x ${SHA} ${name} ${remoteSha}\n`;

  it.each([
    ["a work branch", ref("refs/heads/feature/tables", SHA)],
    ["creating dev", ref("refs/heads/dev", NEW)],
    ["a tag", ref("refs/tags/v1.0.0", NEW)],
    ["nothing", ""],
  ])("allows %s", (_name, input) => {
    expect(allowed(["push"], input)).toBe(true);
  });

  it.each([
    ["main", ref("refs/heads/main", SHA)],
    ["dev", ref("refs/heads/dev", SHA)],
    ["deleting main", `(delete) ${NEW} refs/heads/main ${SHA}\n`],
    ["main after other refs", ref("refs/heads/fix/undo", SHA) + ref("refs/heads/main", SHA)],
  ])("blocks %s", (_name, input) => {
    expect(allowed(["push"], input)).toBe(false);
  });
});

describe("pull request", () => {
  it.each([
    ["main", "release/1.2.0"],
    ["main", "hotfix/crash"],
    ["dev", "feature/tables"],
    ["dev", "chore/sync-main"],
    ["release/1.2.0", "fix/undo"],
  ])("allows into %s from %s", (base, head) => {
    expect(allowed(["pr", base, head])).toBe(true);
  });

  it.each([
    ["main", "dev"],
    ["main", "feature/tables"],
    ["dev", "main"],
    ["dev", "tables"],
  ])("blocks into %s from %s", (base, head) => {
    expect(allowed(["pr", base, head])).toBe(false);
  });
});
