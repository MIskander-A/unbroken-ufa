// Functional and layout checks against the built site.
// Usage: node scripts/verify.mjs [url]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const origin = new URL(url).origin;
const executablePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await chromium.launch({ executablePath, headless: true });
mkdirSync('preview', { recursive: true });
const report = { url, viewports: {}, interactions: {}, errors: [] };

for (const [name, viewport] of Object.entries({
  'desktop-wide': { width: 1440, height: 900 },
  desktop: { width: 1280, height: 800 },
  laptop: { width: 1024, height: 768 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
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
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await pause(90);
    }
    window.scrollTo(0, 0);
    await pause(220);
  });
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => {
    const ids = new Set([...document.querySelectorAll('[id]')].map((el) => el.id));
    const internalLinks = [...document.querySelectorAll('a[href^="#"]')];
    const externalLinks = [...document.querySelectorAll('a[href^="http"]')];
    const allLinks = [...document.querySelectorAll('a')];
    const images = [...document.images];
    const h1s = [...document.querySelectorAll('h1')];
    const clippedByAncestor = (el) => {
      let parent = el.parentElement;
      while (parent && parent !== document.body) {
        if (['hidden', 'clip', 'auto', 'scroll'].includes(getComputedStyle(parent).overflowX)) return true;
        parent = parent.parentElement;
      }
      return false;
    };
    const overflowing = [...document.querySelectorAll('body *')].filter((el) => {
      if (clippedByAncestor(el)) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && (rect.right > window.innerWidth + 0.5 || rect.left < -0.5);
    }).map((el) => `${el.tagName}.${String(el.className).split(' ')[0]}`);
    const visible = (el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };
    const menuButton = document.querySelector('.menu-toggle');
    const nav = document.querySelector('.desktop-nav');
    const revealItems = [...document.querySelectorAll('[data-reveal]')];
    const buttons = [...document.querySelectorAll('.btn, button, summary, .bento-cta, .footer-link, .text-button')].filter(visible);
    return {
      title: document.title,
      lang: document.documentElement.lang,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || overflowing.length > 0,
      overflowing: overflowing.slice(0, 12),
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
      touchControlsUnder44: window.innerWidth <= 960 ? buttons.map((el) => ({ label: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 36), h: Math.round(el.getBoundingClientRect().height) })).filter((item) => item.h < 44) : [],
      unrevealed: revealItems.filter((el) => !el.classList.contains('is-visible')).length,
      revealCount: revealItems.length,
      fontsLoaded: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))],
    };
  });
  report.viewports[name] = { ...info, pageErrors };
  await context.close();
}

// Mobile menu dialog: open, lock scroll, close by Escape, close by link, close at breakpoint.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const button = page.locator('.menu-toggle');
  const menu = page.locator('#mobile-menu');
  const results = {};
  results.initialOpen = await menu.evaluate((el) => el.open);
  await button.click();
  results.open = await menu.evaluate((el) => el.open);
  results.openAria = await button.getAttribute('aria-expanded');
  results.scrollLocked = await page.evaluate(() => document.documentElement.classList.contains('modal-open'));
  results.fullScreen = await menu.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return Math.round(r.width) === window.innerWidth && Math.round(r.height) === window.innerHeight;
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  results.escapeClosed = !(await menu.evaluate((el) => el.open));
  results.escapeAria = await button.getAttribute('aria-expanded');
  results.escapeFocusReturned = await page.evaluate(() => document.activeElement?.classList.contains('menu-toggle'));
  await button.click();
  await menu.locator('a[href="#coach"]').click();
  await page.waitForFunction(() => Math.abs(document.querySelector('#coach').getBoundingClientRect().top - 80) < 3, null, { timeout: 5000 });
  results.linkClosed = !(await menu.evaluate((el) => el.open));
  results.linkTargetNearTop = await page.evaluate(() => Math.round(document.querySelector('#coach').getBoundingClientRect().top));
  await button.click();
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForTimeout(300);
  results.breakpointClosed = !(await menu.evaluate((el) => el.open));
  results.errors = errors;
  report.interactions.mobileMenu = results;
  await context.close();
}

// Booking modal, inline lead form, schedule tabs, FAQ, copy to clipboard.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ru-RU' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const dialog = page.locator('#booking-modal');
  const result = {};

  // Empty submit stays on form step.
  await page.locator('.hero [data-book-trigger]').click();
  result.openedFromHero = await dialog.evaluate((el) => el.open);
  await dialog.locator('[data-step="form"] button[type="submit"]').click();
  result.emptySubmitStaysOnForm = await dialog.locator('[data-step="form"]').isVisible();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  result.escapeClosed = !(await dialog.evaluate((el) => el.open));
  result.unlockedAfterClose = await page.evaluate(() => !document.documentElement.classList.contains('modal-open'));

  // Direction from bento card is preselected.
  await page.locator('.bento-card--kick [data-book-trigger]').click();
  result.prefilledDirection = await dialog.locator('select[name="direction"]').inputValue();
  await dialog.locator('input[name="name"]').fill('Иван');
  await dialog.locator('input[name="phone"]').fill('+7 999 123-45-67');
  await dialog.locator('[data-step="form"] button[type="submit"]').click();
  result.resultVisible = await dialog.locator('[data-step="result"]').isVisible();
  result.preparedText = await dialog.locator('[data-prepared-text]').innerText();
  await dialog.locator('[data-copy-message]').click();
  await page.waitForTimeout(200);
  result.copyLabel = await dialog.locator('[data-copy-label]').innerText();
  result.clipboard = await page.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch { return ''; } });
  await dialog.locator('[data-reset-form]').click();
  result.resetFormVisible = await dialog.locator('[data-step="form"]').isVisible();
  result.resetName = await dialog.locator('input[name="name"]').inputValue();
  await page.keyboard.press('Escape');

  // Inline contact form prepares the same message and opens the result.
  await page.locator('#contacts').scrollIntoViewIfNeeded();
  const inlineForm = page.locator('#contacts [data-lead-form]');
  await inlineForm.locator('input[name="name"]').fill('Анна');
  await inlineForm.locator('input[name="phone"]').fill('+7 900 555-44-33');
  await inlineForm.locator('select[name="direction"]').selectOption('Детский бокс');
  await inlineForm.locator('button[type="submit"]').click();
  result.inlineResultVisible = await dialog.locator('[data-step="result"]').isVisible();
  result.inlinePreparedText = await dialog.locator('[data-prepared-text]').innerText();
  await page.keyboard.press('Escape');

  // Schedule tabs: click Sunday and use keyboard to return to Monday.
  await page.locator('#tab-sun').click();
  result.sundayHours = await page.locator('#day-hours').innerText();
  result.sundaySelected = await page.locator('#tab-sun').getAttribute('aria-selected');
  await page.locator('#tab-sun').press('ArrowRight');
  result.wrapToMonday = await page.locator('#tab-mon').getAttribute('aria-selected');
  result.mondayHours = await page.locator('#day-hours').innerText();

  // FAQ exclusive accordion.
  const faqItems = page.locator('.faq-item');
  await faqItems.nth(1).locator('summary').click();
  await page.waitForTimeout(100);
  result.faqOpenCount = await page.locator('.faq-item[open]').count();
  result.faqSecondOpen = await faqItems.nth(1).evaluate((el) => el.open);
  result.faqFirstClosed = !(await faqItems.nth(0).evaluate((el) => el.open));

  result.errors = errors;
  report.interactions.bookingAndContent = result;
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
