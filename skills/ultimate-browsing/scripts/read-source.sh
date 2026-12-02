#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 3 || -z $2 ]]; then
  echo "Usage: read-source.sh URL EXPECTED-LITERAL NEW-OUTPUT-DIRECTORY" >&2
  exit 2
fi
url=$1
marker=$2
output=$3
umask 077
mkdir -- "$output"

curl_status=0
transfer=$(curl --disable --globoff --silent --show-error --fail --location --max-redirs 5 \
  --proto '=http,https' --proto-redir '=http,https' --max-time 30 --max-filesize 8388608 \
  --output "$output/body" --write-out '%{json}' -- "$url") || curl_status=$?

matched=false
if [[ $curl_status == 0 && -s $output/body ]] && LC_ALL=C grep -aFq -- "$marker" "$output/body"; then
  matched=true
fi
jq --arg url "$url" --argjson matched "$matched" --argjson curlStatus "$curl_status" \
  '{requestedUrl: $url, finalUrl: .url_effective, httpStatus: .http_code, contentType: .content_type,
    downloadedBytes: .size_download, retrievedAt: (now | todateiso8601),
    curlStatus: $curlStatus, markerFound: $matched}' <<< "$transfer" > "$output/receipt.json"
cat "$output/receipt.json"
jq -e '.curlStatus == 0 and (.httpStatus >= 200 and .httpStatus < 300) and .markerFound' \
  "$output/receipt.json" >/dev/null
