"""Inspect four development-only notice exceptions without executing dependencies."""
import hashlib
import json
import re
import urllib.error
import urllib.parse
import urllib.request

targets = [
    ("@humanfs/types", "0.15.0", "humanwhocodes/humanfs"),
    ("keyv", "4.5.4", "jaredwray/keyv"),
    ("natural-compare", "1.4.0", "litejs/natural-compare-lite"),
    ("@rolldown/binding-linux-x64-gnu", "1.3.4", "rolldown/rolldown"),
]

def get(url, limit=2 * 1024 * 1024):
    try:
        with urllib.request.urlopen(url, timeout=12) as response:
            data = response.read(limit + 1)
            assert len(data) <= limit
            return data
    except (urllib.error.URLError, TimeoutError) as error:
        return None

def inspect(url):
    data = get(url)
    if data is None:
        return {"url": url, "available": False}
    body = data.decode("utf8", errors="replace")
    result = {"url": url, "available": True, "bytes": len(data),
              "sha256": hashlib.sha256(data).hexdigest()}
    lower = body.lower()
    result["mitText"] = all(s in lower for s in [
        "permission is hereby granted", "copyright notice",
        "the software is provided", "in no event"])
    result["apacheText"] = all(s in lower for s in [
        "apache license", "version 2.0", "grant of copyright license",
        "redistribution", "limitation of liability", "end of terms and conditions"])
    result["noticeLines"] = [s.strip()[:200] for s in body.splitlines()
                            if re.match(r"^\s*copyright\s*\(c\)", s, re.I)][:20]
    return result

for name, version, repo in targets:
    url = "https://registry.npmjs.org/" + urllib.parse.quote(name, safe="") + "/" + version
    raw = get(url)
    assert raw is not None, name
    manifest = json.loads(raw)
    assert manifest["name"] == name and manifest["version"] == version
    head = manifest.get("gitHead")
    result = {"name": name, "version": version, "gitHead": head,
              "license": manifest.get("license"), "repository": manifest.get("repository"),
              "files": []}
    if head and re.fullmatch(r"[a-f0-9]{40}", head):
        root = "https://raw.githubusercontent.com/" + repo + "/" + head + "/"
        paths = {
            "@humanfs/types": ["packages/types/LICENSE", "packages/core/LICENSE"],
            "keyv": ["LICENSE", "LICENSE.md", "LICENSE.txt", "packages/keyv/LICENSE"],
            "natural-compare": ["LICENSE", "LICENSE.md", "MIT-LICENSE.txt", "README.md"],
            "@rolldown/binding-linux-x64-gnu": ["LICENSE", "THIRD-PARTY-LICENSE"],
        }[name]
        for path in paths:
            result["files"].append(inspect(root + path))
        if name == "natural-compare":
            # The package's author links to a separate MIT text.
            result["files"].append(inspect("https://litejs.com/MIT-LICENSE.txt"))
            result["files"].append(inspect("https://lauri.rooden.ee/mit-license.txt"))
    print("UPSTREAM_LICENSE " + json.dumps(result, separators=(",", ":")), flush=True)
