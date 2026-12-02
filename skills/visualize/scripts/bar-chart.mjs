import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
if (!input || !output || process.argv.length !== 4) {
  console.error('Usage: node bar-chart.mjs FIGURE.json NEW-PAGE.html');
  process.exit(2);
}
const data = JSON.parse(readFileSync(input, 'utf8'));
if (typeof data.title !== 'string' || !data.title.trim() || typeof data.unit !== 'string' ||
    typeof data.method !== 'string' || !data.method.trim() || !Array.isArray(data.rows) ||
    data.rows.some(row => typeof row?.label !== 'string' || !Number.isFinite(row.value) || row.value < 0)) {
  throw new Error('Expected title, unit, method and rows containing a label and a finite nonnegative value.');
}
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const max = data.rows.reduce((largest, row) => Math.max(largest, row.value), 0);
const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 12 });
const rows = data.rows.map(row => `<li><span class="label">${escape(row.label)}</span>
<span class="value">${number.format(row.value)} ${escape(data.unit)}</span>
<div class="track" aria-hidden="true"><span style="width:${max ? 100 * (row.value / max) : 0}%"></span></div></li>`).join('\n');
const title = escape(data.title);
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><style>
:root{color-scheme:light dark;--paper:#fff;--ink:#162433;--muted:#425465;--rule:#d1dbe0;--bar:#086a68}
@media(prefers-color-scheme:dark){:root{--paper:#152128;--ink:#f4f6f7;--muted:#becbd1;--rule:#354851;--bar:#6ed8c7}}
*{box-sizing:border-box}body{background:var(--paper);color:var(--ink);font:1rem/1.5 system-ui,sans-serif;margin:0}
main{margin:0 auto;max-width:50rem;padding:clamp(1rem,4vw,3rem)}h1{font-size:clamp(1.5rem,4vw,2.4rem);line-height:1.15;overflow-wrap:anywhere;margin:0 0 1.5rem}
ul{list-style:none;padding:0}li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.3rem 1rem;margin:1.1rem 0}
.label,.value{overflow-wrap:anywhere}.value{font-variant-numeric:tabular-nums}.track{grid-column:1 / -1;height:.6rem;background:var(--rule)}
.track span{display:block;height:100%;background:var(--bar)}details{color:var(--muted);margin-top:2rem}summary{cursor:pointer}
</style></head><body><main><h1>${title}</h1>${rows ? '<ul>' + rows + '</ul>' : '<p>No observations in the selected data.</p>'}
<details><summary>How this was computed</summary><p>${escape(data.method)}</p></details></main></body></html>\n`;
writeFileSync(output, html, { flag: 'wx', mode: 0o600 });
console.log(output);
