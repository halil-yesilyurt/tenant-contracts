"""Offline regression checks for metrics; never access the network."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "collector", Path(__file__).with_name("collect-adoption.py")
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
calls = []


def fixture(url):
    calls.append(url)
    if "dist-tags" in url:
        return {"latest": "0.1.0-alpha.2", "next": "0.1.0-alpha.2"}
    if "downloads/point" in url:
        return {"package": module.PACKAGE, "start": "2026-12-02", "end": "2026-12-08", "downloads": 0}
    if "api.github.com" in url:
        return {"full_name": "halil-yesilyurt/tenant-contracts", "stargazers_count": 0, "forks_count": 0}
    if "text=tenant-contracts&" in url:
        return {"objects": [{"package": {"name": module.PACKAGE}}]}
    return {"objects": [{"package": {"name": "another-package"}}]}


result = module.collect(fixture)
assert len(calls) == 8 and len(set(calls)) == 8
assert result["downloads"]["available"] and result["downloads"]["downloads"] == 0
assert result["github"]["stars"] == 0
assert result["search"][0]["rank"] == 1
assert all(item["available"] and item["rank"] is None for item in result["search"][1:])


def unavailable(url):
    raise OSError("synthetic unavailable")


failed = module.collect(unavailable)
assert failed["downloads"] == {"available": False}
assert failed["tags"] == {"available": False}
assert all(not item["available"] and "rank" not in item for item in failed["search"])
invalid = module.collect(lambda url: {"downloads": -1})
assert not invalid["downloads"]["available"]
assert not invalid["github"]["available"]
assert not invalid["tags"]["available"]
print("Adoption collector offline checks: PASS")
