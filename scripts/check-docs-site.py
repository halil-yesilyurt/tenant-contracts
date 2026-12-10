"""Validate the public static documentation without network or third-party dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1] / "site"
expected = {"index.html", "quickstart.html", "evidence.html", "security.html"}
base = "https://halil-yesilyurt.github.io/tenant-contracts/"
canonical = {name: base + ("" if name == "index.html" else name) for name in expected}
assert {p.name for p in root.glob("*.html")} == expected
assert {p.name for p in root.iterdir()} == expected | {"site.css", ".nojekyll", "sitemap.xml"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = {}
        self.ids = set()
        self.links = []
        self.meta = {}
        self.current = []
        self.canonical = []
        self.titles = []
        self.in_title = False
        self.lang = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        assert tag not in {"script", "iframe", "form", "object", "embed", "base"}
        assert not any(k.startswith("on") for k in attrs)
        assert "style" not in attrs
        self.tags[tag] = self.tags.get(tag, 0) + 1
        if tag == "html":
            self.lang = attrs.get("lang")
        if "id" in attrs:
            assert attrs["id"] not in self.ids
            self.ids.add(attrs["id"])
        if tag == "meta":
            if "name" in attrs:
                self.meta[attrs["name"]] = attrs.get("content", "")
            assert "http-equiv" not in attrs
        if "href" in attrs:
            assert tag in {"a", "link"}
            if tag == "link":
                if attrs.get("rel") == "canonical":
                    self.canonical.append(attrs["href"])
                    return
                assert attrs.get("rel") == "stylesheet" and attrs["href"] == "site.css"
            self.links.append(attrs["href"])
        assert "src" not in attrs
        if attrs.get("aria-current") == "page":
            self.current.append(attrs["href"])
        if tag == "title":
            self.in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles.append(data)


pages = {}
for name in sorted(expected):
    parser = Page()
    parser.feed((root / name).read_text(encoding="utf-8"))
    parser.close()
    assert parser.lang == "en"
    assert all(parser.tags.get(tag) == 1 for tag in ("title", "h1", "main", "nav"))
    assert parser.meta.get("robots") == "index, follow"
    assert parser.canonical == [canonical[name]]
    assert parser.meta.get("description")
    assert parser.meta.get("viewport")
    assert "main" in parser.ids and "#main" in parser.links
    assert parser.current == ["./" if name == "index.html" else name]
    assert (expected - {"index.html"}) | {"./"} <= set(parser.links)
    pages[name] = parser

assert len({"".join(p.titles) for p in pages.values()}) == len(pages)
assert len({p.meta["description"] for p in pages.values()}) == len(pages)
for name, parser in pages.items():
    for href in parser.links:
        url = urlsplit(href)
        if url.scheme:
            assert url.scheme == "https" and url.netloc in {"github.com", "www.npmjs.com"}
            continue
        assert not url.netloc and not url.query
        target = "index.html" if url.path == "./" else (url.path or name)
        assert target in expected | {"site.css"}
        if url.fragment:
            assert target in pages and url.fragment in pages[target].ids
css = (root / "site.css").read_text(encoding="utf-8")
assert "@import" not in css and "url(" not in css
ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
sitemap = ElementTree.parse(root / "sitemap.xml").getroot()
assert sitemap.tag == ns + "urlset"
locations = [node.findtext(ns + "loc") for node in sitemap]
assert len(locations) == len(expected) and set(locations) == set(canonical.values())
assert all(node.tag == ns + "url" and len(node) == 1 for node in sitemap)
print("Static documentation: 4 pages, canonical URLs, sitemap, navigation and no remote assets: PASS")
