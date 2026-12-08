"""Check exact locked third-party tarballs; never execute or extract them."""
import base64
import hashlib
import io
import json
import re
import tarfile
import urllib.request

targets = {
    "@humanfs/types": "0.15.0",
    "esrecurse": "4.3.0",
    "imurmurhash": "0.1.4",
    "keyv": "4.5.4",
    "natural-compare": "1.4.0",
    "@rolldown/binding-linux-x64-gnu": "1.3.4",
    "pg-types": "2.2.0",
    "pgpass": "1.0.5",
}
locks = ["package-lock.json", "experiments/vitest/package-lock.json",
         "experiments/remaining-producers/package-lock.json"]
results = []
for name, version in targets.items():
    candidates = []
    for path in locks:
        with open(path, encoding="utf8") as handle:
            data = json.load(handle)
        for key, entry in data["packages"].items():
            if key.split("node_modules/")[-1] == name and entry.get("version") == version:
                candidates.append(entry)
    assert candidates, name
    entry = candidates[0]
    assert all(e["integrity"] == entry["integrity"] for e in candidates)
    assert entry["resolved"].startswith("https://registry.npmjs.org/")
    with urllib.request.urlopen(entry["resolved"], timeout=30) as response:
        assert response.geturl().startswith("https://registry.npmjs.org/")
        payload = response.read(64 * 1024 * 1024 + 1)
    assert len(payload) <= 64 * 1024 * 1024
    algorithm, expected = entry["integrity"].split("-", 1)
    assert algorithm in ("sha512", "sha1")
    assert base64.b64encode(hashlib.new(algorithm, payload).digest()).decode() == expected
    evidence = []
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as archive:
        members = archive.getmembers()
        assert len(members) <= 10000
        assert sum(max(m.size, 0) for m in members) <= 256 * 1024 * 1024
        manifest = json.load(archive.extractfile("package/package.json"))
        assert manifest["name"] == name and manifest["version"] == version
        for member in members:
            if not member.isfile() or member.size > 512 * 1024:
                continue
            if not re.search(r"(licen[cs]e|copying|notice|readme|[.](js|ts|md|txt)$)", member.name, re.I):
                continue
            content = archive.extractfile(member).read().decode("utf8", errors="replace")
            markers = []
            if "Permission is hereby granted, free of charge" in content and "THE SOFTWARE IS PROVIDED" in content:
                markers.append("MIT-text")
            if "Redistribution and use in source and binary forms" in content and "THIS SOFTWARE IS PROVIDED" in content:
                markers.append("BSD-text")
            if "Apache License" in content and "Version 2.0" in content:
                markers.append("Apache-2.0-reference-or-text")
            if markers:
                evidence.append({"path": member.name, "markers": markers})
        results.append({"name": name, "version": version, "license": manifest.get("license"),
                        "integrityVerified": True, "noticeEvidence": evidence,
                        "shippedRuntime": False})
print("M4_NOTICE_REVIEW " + json.dumps(results, separators=(",", ":")))
