// Runs axe-core against desktop and mobile renders.
// Usage: node scripts/axe.mjs [url]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const executablePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await chromium.launch({ executablePath, headless: true });
const report = {};
for (const [name, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU' });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await pause(80);
    }
    document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
    window.scrollTo(0, 0);
    await pause(800);
  });
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async () => await axe.run(document, { resultTypes: ['violations', 'incomplete'] }));
  report[name] = {
    violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 8) })),
    incomplete: results.incomplete.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      count: v.nodes.length,
      nodes: v.nodes.slice(0, 5).map((n) => ({ target: n.target, html: n.html.slice(0, 220), summary: n.failureSummary?.slice(0, 300) })),
    })),
  };
  await context.close();
}
await browser.close();
writeFileSync('preview/axe-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
