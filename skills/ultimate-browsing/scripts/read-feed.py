"""Read matching records from a retrieved RSS or Atom feed using the standard library."""
import argparse
import json
from pathlib import Path
from urllib.parse import urljoin
from xml.etree import ElementTree as ET


def records(body: bytes, query: str, base_url: str) -> list[dict[str, str]]:
    root = ET.fromstring(body)
    if root.tag == "{http://www.w3.org/2005/Atom}feed":
        entries = root.findall("{*}entry")
    elif root.tag == "rss":
        entries = root.findall("./channel/item")
    elif root.tag == "{http://www.w3.org/1999/02/22-rdf-syntax-ns#}RDF":
        entries = root.findall("{*}item")
    else:
        raise ValueError("expected an RSS or Atom feed")
    matches = []
    for item in entries:
        title = "".join(item.find("{*}title").itertext()) if item.find("{*}title") is not None else ""
        record_id = item.findtext("{*}id") or item.findtext("{*}guid") or ""
        if query.casefold() not in title.casefold() and query != record_id:
            continue
        link = next((link for link in item.findall("{*}link") if link.get("rel", "alternate") == "alternate"), None)
        href = (link.get("href") or link.text or "") if link is not None else ""
        xml_base = "{http://www.w3.org/XML/1998/namespace}base"
        record_base = urljoin(urljoin(base_url, root.get(xml_base, "")), item.get(xml_base, ""))
        if link is not None:
            record_base = urljoin(record_base, link.get(xml_base, ""))
        date = item.findtext("{*}published") or item.findtext("{*}pubDate") or item.findtext("{*}updated") or ""
        matches.append({"id": record_id, "title": title, "date": date, "url": urljoin(record_base, href) if href else ""})
    return matches


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("body", type=Path)
    parser.add_argument("query", help="part of a title or an exact record ID")
    parser.add_argument("--base-url", default="", help="source URL for relative feed links")
    args = parser.parse_args()
    try:
        output = records(args.body.read_bytes(), args.query, args.base_url)
    except (OSError, ET.ParseError, ValueError) as error:
        parser.exit(2, f"read-feed: {error}\n")
    print(json.dumps(output, ensure_ascii=False, indent=2))
    raise SystemExit(0 if output else 1)
