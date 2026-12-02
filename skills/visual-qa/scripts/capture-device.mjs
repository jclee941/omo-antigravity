import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const [url, readySelector, device, output] = process.argv.slice(2);
if (!url || !readySelector || !device || !output || process.argv.length !== 6) {
  console.error('Usage: node capture-device.mjs URL READY-SELECTOR "iPhone 14"|wide NEW-OUTPUT-DIRECTORY');
  process.exit(2);
}
const projectRequire = createRequire(resolve('package.json'));
const candidates = ['playwright', '@playwright/test', 'playwright-core'];
const entry = candidates.map(name => {
  try {
    return projectRequire.resolve(name);
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return undefined;
  }
}).find(Boolean);
if (!entry) throw new Error('Run from a project with Playwright, @playwright/test, or playwright-core installed.');
const { chromium, devices } = projectRequire(entry);
const profile = device === 'wide' ? { viewport: { width: 1920, height: 1080 } } : devices[device];
if (!profile) throw new Error(`Unknown Playwright device: ${device}`);
await mkdir(output, { mode: 0o700 });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ ...profile, colorScheme, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.locator(readySelector).first().waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      for (const edge of ['top', 'end']) {
        const metrics = await page.evaluate(async edge => {
          window.scrollTo({ top: edge === 'top' ? 0 : document.documentElement.scrollHeight, behavior: 'instant' });
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return { url: location.href, width: innerWidth, height: innerHeight, scrollY,
            pixelRatio: devicePixelRatio, touchPoints: navigator.maxTouchPoints,
            dark: matchMedia('(prefers-color-scheme: dark)').matches,
            reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
        }, edge);
        const prefix = join(output, `${colorScheme}-${edge}`);
        await writeFile(prefix + '.json', JSON.stringify(metrics, null, 2) + '\n');
        await page.screenshot({ path: prefix + '.png' });
        console.log(prefix + '.png');
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
