"""Bounded, redacted audit of retained GitHub Actions logs; no log extraction."""

import collections
import io
import json
import os
import re
import subprocess
import zipfile

REPO = os.environ["GITHUB_REPOSITORY"]
CURRENT = int(os.environ["GITHUB_RUN_ID"])
MAX_RUNS = 400
MAX_ATTEMPTS = 500
MAX_ZIP = 32 * 1024 * 1024
MAX_UNCOMPRESSED = 64 * 1024 * 1024

RULES = {
    "private-key": rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----",
    "github-token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{30,255})\b",
    "npm-token": rb"\bnpm_[A-Za-z0-9]{36,255}\b",
    "aws-access-id": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "slack-token": rb"\bxox[baprs]-[A-Za-z0-9-]{20,255}\b",
    "stripe-live": rb"\b(?:sk|rk)_live_[A-Za-z0-9]{16,255}\b",
    "google-api-key": rb"\bAIza[A-Za-z0-9_-]{35}\b",
    "credential-url": rb"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|https?)://[^/\s:@]+:[^/\s@]+@",
    "credential-assignment": rb"\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password|passwd|authorization)\s*[:=]\s*[\"'][A-Za-z0-9_./+=-]{24,512}[\"']",
}
PATTERNS = {name: re.compile(pattern, re.I if name in (
    "credential-url", "credential-assignment"
) else 0) for name, pattern in RULES.items()}


def api(path):
    # Never echo stderr, response bodies, authentication or signed URLs.
    result = subprocess.run(
        ["gh", "api", path],
        capture_output=True,
        check=False,
        timeout=30,
    )
    if result.returncode:
        raise RuntimeError("api-unavailable")
    return result.stdout


def list_runs():
    runs = {}
    complete = False
    for page in range(1, MAX_RUNS // 100 + 1):
        data = json.loads(api(
            f"repos/{REPO}/actions/runs?per_page=100&page={page}"
        ))
        items = data["workflow_runs"]
        for run in items:
            runs[run["id"]] = run
        if len(items) < 100 or len(runs) >= data["total_count"]:
            complete = True
            break
    return list(runs.values()), complete


def scan_archive(payload):
    if len(payload) > MAX_ZIP:
        raise ValueError("compressed-limit")
    totals = collections.Counter()
    entries = 0
    bytes_scanned = 0
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        files = [entry for entry in archive.infolist() if not entry.is_dir()]
        if len(files) > 2000 or sum(entry.file_size for entry in files) > MAX_UNCOMPRESSED:
            raise ValueError("archive-limit")
        for entry in files:
            # Read only, never extract; names or matched strings are not emitted.
            with archive.open(entry) as stream:
                content = stream.read(MAX_UNCOMPRESSED + 1)
            if len(content) > MAX_UNCOMPRESSED or len(content) != entry.file_size:
                raise ValueError("entry-limit")
            entries += 1
            bytes_scanned += len(content)
            for name, pattern in PATTERNS.items():
                totals[name] += len(pattern.findall(content))
    return entries, bytes_scanned, {key: count for key, count in totals.items() if count}


def main():
    assert PATTERNS["github-token"].search(b"gh" + b"p_" + b"A" * 36)
    assert PATTERNS["credential-url"].search(b"postgres" + b"://a:b@localhost/db")
    runs, complete = list_runs()
    attempted = 0
    scanned = 0
    entries = 0
    size = 0
    pending = []
    unavailable = []
    findings = []
    cap_reached = False
    for run in sorted(runs, key=lambda item: item["id"]):
        run_id = run["id"]
        if run_id == CURRENT:
            continue
        if run["status"] != "completed":
            pending.append(run_id)
            continue
        for attempt in range(1, run.get("run_attempt", 1) + 1):
            if attempted >= MAX_ATTEMPTS:
                cap_reached = True
                break
            attempted += 1
            try:
                payload = api(f"repos/{REPO}/actions/runs/{run_id}/attempts/{attempt}/logs")
                count, length, matches = scan_archive(payload)
            except (RuntimeError, subprocess.TimeoutExpired, ValueError, OSError, zipfile.BadZipFile):
                unavailable.append({"run": run_id, "attempt": attempt})
                continue
            scanned += 1
            entries += count
            size += length
            if matches:
                findings.append({"run": run_id, "attempt": attempt, "rules": matches})
        if cap_reached:
            break
    print("M4_HOSTED_LOG_REVIEW " + json.dumps({
        "listedRuns": len(runs),
        "paginationComplete": complete,
        "currentRunExcluded": CURRENT,
        "attemptsRequested": attempted,
        "attemptsScanned": scanned,
        "logEntriesScanned": entries,
        "bytesScanned": size,
        "noncompletedRuns": pending,
        "unavailableAttempts": unavailable,
        "attemptCapReached": cap_reached,
        "findings": findings,
        "scope": "retained accessible completed attempts at snapshot; heuristic patterns only",
    }, separators=(",", ":")))


if __name__ == "__main__":
    main()
