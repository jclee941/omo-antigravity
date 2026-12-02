---
name: ultimate-browsing
description: "Retrieve publicly available sources, platform feeds, documented APIs and historical snapshots, with evidence of what was actually retrieved."
---

# Ultimate browsing

Modified from the OmO source-selection and provenance workflow for Antigravity. Match the type of evidence to the question. For a successful retrieval, inspect the body and preserve its source URL. A 200 response can be a generic shell, soft 404, or a login page.

| Need | Source and positive check |
| --- | --- |
| Current article or documentation | Open the publisher's URL and verify the requested heading and passage. For client-rendered details use the native browser subagent on the same authorized page. |
| Platform entry, release or feed item | Use the publisher's documented public API, RSS/Atom feed, or official CLI. Match the record identifier and inspect the specific fields used in the answer. |
| Historical version of a public page | Obtain a dated snapshot from an archive with public access. Verify the snapshot itself contains the requested material. Record capture time, original URL, and archived URL. |
| Supplied export or excerpt | Read the file or content the user provided. Attribute the findings to this copy and preserve its stated date. |

See the [public reader and archive recipes](references/public-readers.md) for RSS/Atom parsing, platform and media metadata, and timestamped archive lookup.

## Fetch an identified public source

The supplied shell helper reads one URL over HTTP(S), follows ordinary redirects, retains the response body and writes a retrieval receipt. Give it an **expected string from the relevant document** and a new directory for the result. It requires Bash, curl 7.70+, and jq. Resolve the path from this skill's installation directory.

```bash
bash "/absolute/path/to/ultimate-browsing/scripts/read-source.sh" \
  'https://example.org/feed.xml' 'unique item title' /tmp/omo-feed-result
```

Inspect `body` and `receipt.json` in the result directory. For JSON use `jq` to verify the fields of the selected object. For HTML, confirm the matching passage belongs to the rendered article. A raw marker match can also come from navigation, markup or an embedded script. A missing marker yields a nonzero exit even when the server responds 200. A denied request, rate limit, or authentication prompt requires following the publisher's access process. The browser workflow supports a handoff for the user's authorized session.

Report the final URL, origin or archive, retrieval time, the specific claim the source supports, and any missing material. Label archive capture time separately from today's retrieval. Check the original when the answer depends on current state.

This port includes a local HTTP reader and the source-selection workflow. [Upstream skill and attribution](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills/ultimate-browsing) · [OmO license](../../licenses/oh-my-openagent.md)
