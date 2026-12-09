"""Offline regression checks for metrics; never access the network."""
import importlib.util
from pathlib import Path
from urllib.parse import urlencode

spec = importlib.util.spec_from_file_location(
    "collector", Path(__file__).with_name("collect-adoption.py")
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
calls = []

# Match complete expected URLs, not arbitrary substrings or host suffixes.
fixtures = {
    "https://registry.npmjs.org/-/package/tenant-contracts/dist-tags": {
        "latest": "0.1.0-alpha.2", "next": "0.1.0-alpha.2"
    },
    "https://api.npmjs.org/downloads/point/last-week/tenant-contracts": {
        "package": module.PACKAGE, "start": "2026-12-02", "end": "2026-12-08", "downloads": 0
    },
    "https://api.github.com/repos/halil-yesilyurt/tenant-contracts": {
        "full_name": "halil-yesilyurt/tenant-contracts", "stargazers_count": 0, "forks_count": 0
    },
}
for query in module.QUERIES:
    url = "https://registry.npmjs.org/-/v1/search?" + urlencode({"text": query, "size": 20})
    fixtures[url] = {
        "objects": [
            {"package": {"name": module.PACKAGE if query == module.PACKAGE else "another-package"}}
        ]
    }


def fixture(url):
    calls.append(url)
    if url not in fixtures:
        raise AssertionError("Unexpected endpoint")
    return fixtures[url]


result = module.collect(fixture)
assert len(calls) == 8 and set(calls) == set(fixtures)
assert result["downloads"]["available"] and result["downloads"]["downloads"] == 0
assert result["github"]["stars"] == 0
assert result["search"][0]["rank"] == 1
assert all(item["available"] and item["rank"] is None for item in result["search"][1:])
for unexpected in (
    "https://example.invalid/?host=api.github.com",
    "https://api.github.com.example.invalid/repos/halil-yesilyurt/tenant-contracts",
    "https://api.github.com/repos/another/repository",
):
    try:
        fixture(unexpected)
    except AssertionError:
        pass
    else:
        raise AssertionError("Unexpected endpoint accepted")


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
