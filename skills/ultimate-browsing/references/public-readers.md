# Public feeds, APIs, media, and snapshots

Start with the requested record, date and publisher. Public release feeds, RSS/Atom feeds, platform-provided exports, and documented public APIs often expose a stable record identifier. Read the endpoint's permission, pagination and quota documentation. For social posts and regional platforms, use an official permalink or documented reader available to the account; match the author, post identifier, timestamp and original language. For podcasts or videos, prefer the publisher's transcript or captions when available, and cite the exact episode and time range. Record the track language and whether it was automatically generated.

Use the sibling HTTP reader for a known URL. Inspect returned HTML metadata (`link rel=canonical`, Open Graph or JSON-LD) for a publisher and date and corroborate it against visible content. Locate feeds through the page's own alternate links. A feed parser produces candidate records; inspect the cited link when the answer needs more than the feed provides.

```bash
bash "$skill/scripts/read-source.sh" "$feed_url" "$expected_title" /tmp/omo-feed
python3 -B "$skill/scripts/read-feed.py" /tmp/omo-feed/body "$expected_title"
```

For dated public material, query the Internet Archive availability endpoint with the original public URL and target date. The nearest available capture can be earlier or later than the request.

```bash
curl --silent --show-error --fail --max-time 20 --get 'https://archive.org/wayback/available' \
  --data-urlencode "url=$original_url" --data-urlencode "timestamp=$date" |
  jq -e '.archived_snapshots.closest | select(.available == true and .status == "200") | {url,timestamp}'
```

Open the returned timestamped URL and check that the original document title and relevant passage are present. A toolbar, saved redirect, archive calendar, search result or neighboring capture does not establish that the passage existed on the target date. Keep the original URL, returned archive URL and capture timestamp together. Cite live public sources as live, archive snapshots as historical, and secondary summaries as secondary. [Wayback availability API](https://archive.org/help/wayback_api.php)
