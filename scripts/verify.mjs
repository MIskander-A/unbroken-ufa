// Functional and layout checks against the built preview.
// Usage: node scripts/verify.mjs [url]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await chromium.launch({ executablePath, headless: true });
mkdirSync('preview', { recursive: true });
const report = { url, viewports: {}, interactions: {}, errors: [] };

for (const [name, viewport] of Object.entries({
  'desktop-wide': { width: 1440, height: 900 },
  'desktop': { width: 1280, height: 800 },
  'laptop': { width: 1024, height: 768 },
  'tablet': { width: 768, height: 1024 },
  'mobile': { width: 390, height: 844 },
  'mobile-small': { width: 320, height: 740 },
})) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU', deviceScaleFactor: 1 });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') pageErrors.push(msg.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await pause(80);
    }
    window.scrollTo(0, 0);
    await pause(200);
  });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const ids = new Set([...document.querySelectorAll('[id]')].map((el) => el.id));
    const internalLinks = [...document.querySelectorAll('a[href^="#"]')];
    const externalLinks = [...document.querySelectorAll('a[href^="http"]')];
    const allLinks = [...document.querySelectorAll('a')];
    const images = [...document.images];
    const h1s = [...document.querySelectorAll('h1')];
    const overflowing = [...document.querySelectorAll('body *')].filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && (rect.right > window.innerWidth + 0.5 || rect.left < -0.5);
    }).map((el) => `${el.tagName}.${String(el.className).split(' ')[0]}`);
    const visible = (el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };
    const menuButton = document.querySelector('.menu-toggle');
    const nav = document.querySelector('.site-nav');
    return {
      title: document.title,
      lang: document.documentElement.lang,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth || overflowing.length > 0,
      overflowing: overflowing.slice(0, 10),
      h1Count: h1s.length,
      h1Text: h1s.map((el) => el.innerText.replace(/\n/g, ' / ')),
      h1Font: h1s[0] ? getComputedStyle(h1s[0]).fontFamily : null,
      bodyFont: getComputedStyle(document.body).fontFamily,
      h2Count: document.querySelectorAll('h2').length,
      brokenAnchors: internalLinks.filter((a) => !ids.has(a.getAttribute('href').slice(1))).map((a) => a.getAttribute('href')),
      internalLinkCount: internalLinks.length,
      externalLinkCount: externalLinks.length,
      externalWithoutSafeTarget: externalLinks.filter((a) => a.target !== '_blank' || !a.rel.includes('noopener')).map((a) => a.href),
      externalHosts: [...new Set(externalLinks.map((a) => new URL(a.href).host))],
      unfilledHrefs: allLinks.filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
      images: images.map((img) => ({ file: new URL(img.currentSrc).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0, alt: img.alt })),
      imagesWithoutAlt: images.filter((img) => !img.alt).length,
      menuButtonVisible: menuButton ? visible(menuButton) : false,
      desktopNavVisible: nav ? visible(nav) : false,
      touchControlsUnder44: window.innerWidth <= 980
        ? [...document.querySelectorAll('a.button, button')].filter(visible).map((el) => Math.round(el.getBoundingClientRect().height)).filter((h) => h < 44)
        : [],
      fontsLoaded: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))],
    };
  });
  report.viewports[name] = { ...info, pageErrors };
  await context.close();
}

// Mobile menu: open, close by Escape with focus return, close by link, close on breakpoint change.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const button = page.locator('.menu-toggle');
  const menu = page.locator('#mobile-menu');
  const results = {};
  results.initialHidden = await menu.getAttribute('hidden') !== null;
  results.initialAria = await button.getAttribute('aria-expanded');
  await button.click();
  results.openHidden = await menu.getAttribute('hidden') !== null;
  results.openAria = await button.getAttribute('aria-expanded');
  results.openIcon = await page.evaluate(() => ({
    menu: !document.querySelector('.menu-toggle__open').hasAttribute('hidden'),
    close: !document.querySelector('.menu-toggle__close').hasAttribute('hidden'),
  }));
  await page.keyboard.press('Escape');
  results.escapeClosed = await menu.getAttribute('hidden') !== null;
  results.escapeFocusReturned = await page.evaluate(() => document.activeElement?.classList.contains('menu-toggle'));
  await button.click();
  await menu.locator('a[href="#coach"]').click();
  await page.waitForFunction(() => Math.abs(document.querySelector('#coach').getBoundingClientRect().top - 72) < 3, null, { timeout: 4000 });
  results.linkClosed = await menu.getAttribute('hidden') !== null;
  results.linkTargetNearTop = await page.evaluate(() => {
    const top = document.querySelector('#coach').getBoundingClientRect().top;
    return Math.round(top);
  });
  await button.click();
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForTimeout(250);
  results.breakpointClosed = await menu.getAttribute('hidden') !== null;
  report.interactions.mobileMenu = results;
  await context.close();
}

// Keyboard: skip link appears first, Enter lands on main.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ru-RU' });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  const first = await page.evaluate(() => ({ cls: document.activeElement?.className, text: document.activeElement?.textContent?.trim(), visible: document.activeElement?.getBoundingClientRect().top >= 0 }));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const hash = await page.evaluate(() => window.location.hash);
  report.interactions.keyboard = { first, hash };
  await context.close();
}

await browser.close();
writeFileSync('preview/verify-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
