import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import process from "node:process";

const limit = 2 * 1024 * 1024;
const git = (args, options = {}) =>
  execFileSync("git", args, { maxBuffer: 32 * 1024 * 1024, ...options });

// Deliberately limited heuristic coverage, not a replacement for secret scanning.
// Never emit source text, credentials, paths, author names or commit messages.
const rules = [
  ["private-key", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  ["github-token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{30,255})\b/],
  ["npm-token", /\bnpm_[A-Za-z0-9]{36,255}\b/],
  ["aws-access-id", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["slack-token", /\bxox[baprs]-[A-Za-z0-9-]{20,255}\b/],
  ["stripe-live", /\b(?:sk|rk)_live_[A-Za-z0-9]{16,255}\b/],
  ["google-api-key", /\bAIza[A-Za-z0-9_-]{35}\b/],
  [
    "credential-url",
    /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|https?):\/\/[^/\s:@]+:[^/\s@]+@/i,
  ],
  [
    "credential-assignment",
    /\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password|passwd|authorization)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{24,512}["']/i,
  ],
];

const matches = (value) => rules.filter(([, pattern]) => pattern.test(value)).map(([id]) => id);

// Synthetic fragments are assembled to avoid embedding complete fake tokens.
assert.deepEqual(matches("ordinary documentation"), []);
assert.ok(matches("gh" + "p_" + "A".repeat(36)).includes("github-token"));
assert.ok(matches("-----BEGIN " + "PRIVATE KEY-----").includes("private-key"));
assert.ok(matches("postgres" + "://user:example@localhost/db").includes("credential-url"));
assert.ok(matches('password="' + "a".repeat(24) + '"').includes("credential-assignment"));

const refs = git(
  ["for-each-ref", "--format=%(objectname)", "refs/heads", "refs/remotes", "refs/tags"],
  {
    encoding: "utf8",
  },
)
  .trim()
  .split("\n")
  .filter(Boolean);
const listed = git(["rev-list", "--objects", "--all", "--no-object-names"], { encoding: "utf8" });
const ids = [...new Set(listed.trim().split("\n").filter(Boolean))];
for (const id of ids) assert.match(id, /^[a-f0-9]{40,64}$/);
const metadata = git(["cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)"], {
  input: ids.join("\n") + "\n",
  encoding: "utf8",
});
const counts = { blobs: 0, commits: 0, tags: 0, trees: 0, binary: 0, oversized: 0, scanned: 0 };
const findings = [];
for (const line of metadata.trim().split("\n")) {
  const [oid, kind, sizeText] = line.split(" ");
  const size = Number(sizeText);
  assert.match(oid, /^[a-f0-9]{40,64}$/);
  assert.ok(["blob", "commit", "tag", "tree"].includes(kind));
  assert.ok(Number.isSafeInteger(size) && size >= 0);
  counts[kind + "s"] += 1;
  if (size > limit) {
    counts.oversized += 1;
    continue;
  }
  // Tree names can contain secrets too; use git ls-tree output for trees.
  const data = kind === "tree" ? git(["ls-tree", "-z", oid]) : git(["cat-file", kind, oid]);
  if (kind !== "tree" && data.includes(0)) {
    counts.binary += 1;
    continue;
  }
  counts.scanned += 1;
  const rulesMatched = matches(data.toString("utf8"));
  if (rulesMatched.length) findings.push({ oid, kind, rules: rulesMatched });
}
process.stdout.write(
  "M4_HISTORY_SCAN " +
    JSON.stringify({
      schemaVersion: 1,
      shallow: git(["rev-parse", "--is-shallow-repository"], { encoding: "utf8" }).trim(),
      refCount: refs.length,
      uniqueRefHeads: new Set(refs).size,
      objects: ids.length,
      counts,
      findings,
      scope:
        "reachable fetched refs; bounded heuristic rules; no raw matches; not a security guarantee",
    }) +
    "\n",
);
