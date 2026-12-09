"""Collect bounded public metadata; no credentials, package downloads or writes."""
import datetime
import json
import urllib.parse
import urllib.request

PACKAGE = "tenant-contracts"
QUERIES = (
    PACKAGE,
    "tenant isolation testing",
    "postgresql rls testing",
    "multi-tenant authorization testing",
    "contract-based authorization testing",
)
LIMIT = 2 * 1024 * 1024


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch(url):
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}), NoRedirect()
    )
    request = urllib.request.Request(
        url, headers={"Accept": "application/json", "User-Agent": "tenant-contracts-metrics/1"}
    )
    with opener.open(request, timeout=15) as response:
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError("response exceeds limit")
    return json.loads(data)


def count(value):
    if type(value) is not int or value < 0:
        raise ValueError("invalid count")
    return value


def collect(get=fetch):
    def safe(url, parse):
        try:
            return {"available": True, **parse(get(url))}
        except (OSError, ValueError, TypeError, KeyError, AttributeError):
            return {"available": False}

    def tags(data):
        latest, next_version = data["latest"], data["next"]
        if not all(isinstance(v, str) and 0 < len(v) <= 100 for v in (latest, next_version)):
            raise ValueError("invalid tag")
        return {"latest": latest, "next": next_version}

    def downloads(data):
        if data["package"] != PACKAGE:
            raise ValueError("unexpected package")
        start = datetime.date.fromisoformat(data["start"])
        end = datetime.date.fromisoformat(data["end"])
        if start > end:
            raise ValueError("invalid window")
        return {"downloads": count(data["downloads"]), "start": str(start), "end": str(end)}

    def search(data):
        objects = data["objects"]
        if not isinstance(objects, list) or len(objects) > 20:
            raise ValueError("invalid results")
        names = [item["package"]["name"] for item in objects]
        if not all(isinstance(name, str) for name in names):
            raise ValueError("invalid name")
        return {
            "returned": len(names),
            "rank": names.index(PACKAGE) + 1 if PACKAGE in names else None,
        }

    def github(data):
        if data["full_name"] != "halil-yesilyurt/tenant-contracts":
            raise ValueError("unexpected repository")
        return {"stars": count(data["stargazers_count"]), "forks": count(data["forks_count"])}

    return {
        "schemaVersion": 1,
        "collectedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "tags": safe("https://registry.npmjs.org/-/package/tenant-contracts/dist-tags", tags),
        "downloads": safe("https://api.npmjs.org/downloads/point/last-week/tenant-contracts", downloads),
        "github": safe("https://api.github.com/repos/halil-yesilyurt/tenant-contracts", github),
        "search": [
            {
                "query": query,
                **safe(
                    "https://registry.npmjs.org/-/v1/search?"
                    + urllib.parse.urlencode({"text": query, "size": 20}),
                    search,
                ),
            }
            for query in QUERIES
        ],
    }


if __name__ == "__main__":
    print(json.dumps(collect(), indent=2))
