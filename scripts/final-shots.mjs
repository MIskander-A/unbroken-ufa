// Final screenshots for the handoff.
// Usage: node scripts/final-shots.mjs [url]
// Writes top-view shots plus viewport segments that scripts/stitch-overview.py turns into full-page overviews.
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const out = 'preview';
const segments = `${out}/_segments`;
const executablePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await chromium.launch({ executablePath, headless: true });

async function open(viewport) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU', deviceScaleFactor: 1, colorScheme: 'dark' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await page.waitForTimeout(900);
  return { context, page, errors };
}

async function topShot(name, viewport) {
  const { context, page, errors } = await open(viewport);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, `${viewport.width}x${viewport.height}`, 'errors:', errors.length);
  await context.close();
}

async function menuShot() {
  const { context, page, errors } = await open({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/mobile-menu.png` });
  console.log('mobile-menu', 'errors:', errors.length);
  await context.close();
}

async function bookingShots() {
  const { context, page, errors } = await open({ width: 1440, height: 1000 });
  await page.locator('.hero [data-book-trigger]').click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/booking-form.png` });
  await page.locator('#booking-modal input[name="name"]').fill('Иван');
  await page.locator('#booking-modal input[name="phone"]').fill('+7 999 123-45-67');
  await page.locator('#booking-modal select[name="direction"]').selectOption('Кикбоксинг');
  await page.locator('#booking-modal [data-step="form"] button[type="submit"]').click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/booking-result.png` });
  console.log('booking-modal', 'errors:', errors.length);
  await context.close();
}

async function overview(name, viewport) {
  const { context, page, errors } = await open(viewport);
  // For a clean stitched overview the header stays in flow and the skip-link is hidden.
  await page.addStyleTag({ content: '.site-header{position:static !important}.skip-link{display:none !important}' });
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await pause(180);
    }
    window.scrollTo(0, 0);
    await pause(200);
  });
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0));
  await page.waitForTimeout(400);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const meta = { viewportHeight: viewport.height, height, segments: [] };
  let index = 0;
  for (let y = 0; y < height; y += viewport.height) {
    const actual = Math.min(y, height - viewport.height);
    await page.evaluate((top) => window.scrollTo(0, top), actual);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${segments}/${name}-${String(index).padStart(2, '0')}.png` });
    meta.segments.push({ y, actual, file: `${name}-${String(index).padStart(2, '0')}.png` });
    index++;
  }
  writeFileSync(`${segments}/_${name}-meta.json`, JSON.stringify(meta));
  console.log(name, 'segments:', index, 'height:', height, 'errors:', errors.length);
  await context.close();
}

if (process.argv.includes('--clean')) rmSync(segments, { recursive: true, force: true });
mkdirSync(segments, { recursive: true });
await topShot('desktop-1440', { width: 1440, height: 900 });
await topShot('laptop-1024', { width: 1024, height: 768 });
await topShot('tablet-768', { width: 768, height: 1024 });
await topShot('mobile-390', { width: 390, height: 844 });
await topShot('small-320', { width: 320, height: 740 });
await menuShot();
await bookingShots();
await overview('desktop', { width: 1440, height: 900 });
await overview('mobile', { width: 390, height: 844 });
await browser.close();
