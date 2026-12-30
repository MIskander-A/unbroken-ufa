// Generates public/og-cover.jpg (1200×630) from the same type, palette and photo as the site.
// Usage: node scripts/make-og.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const fontCss = readFileSync('src/styles/fonts.css', 'utf8').replace(/url\('\.\.\/assets\/fonts\/([^']+)'\)/g, (_match, file) => {
  const data = readFileSync(`src/assets/fonts/${file}`).toString('base64');
  return `url('data:font/woff2;base64,${data}')`;
});
const photo = readFileSync('src/assets/images/coach-artur-639.webp').toString('base64');

const html = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><style>
${fontCss}
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{position:relative;background:#0A0A0A;color:#fff;font-family:'Manrope',sans-serif}
.photo{position:absolute;top:0;right:0;width:570px;height:100%;overflow:hidden}
.photo img{width:100%;height:100%;object-fit:cover;object-position:center 18%;filter:grayscale(1) contrast(1.16) brightness(.86)}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,#0A0A0A 0%,#0A0A0A 51%,rgba(10,10,10,.8) 62%,rgba(10,10,10,.1) 100%),linear-gradient(180deg,rgba(10,10,10,0) 55%,rgba(10,10,10,.9) 100%)}
.content{position:relative;z-index:2;height:100%;padding:48px 64px 44px;display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;gap:12px;font-family:'Oswald';font-size:28px;font-weight:600;letter-spacing:.04em;line-height:1}
.brand i{display:block;width:7px;height:36px;background:#FF2A2A;transform:skewX(-13deg)}
.kicker{display:flex;align-items:center;gap:12px;margin-bottom:14px;color:#A1A1AA;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
.kicker:before{content:'';width:28px;height:2px;background:#FF2A2A}
h1{margin:0;font-family:'Oswald';font-size:92px;font-weight:600;line-height:.84;letter-spacing:-.01em;text-transform:uppercase}
h1 span{display:block}h1 .red{color:#FF2A2A}
.facts{display:flex;gap:28px;align-items:center;color:#fff}
.facts b{font-family:'Oswald';font-size:30px;font-weight:600;line-height:1;margin-right:8px}
.facts span{font-size:11px;font-weight:600;color:#A1A1AA;letter-spacing:.08em;text-transform:uppercase}
.facts .divider{width:1px;height:34px;background:rgba(255,255,255,.16)}
</style></head><body>
<div class="photo"><img src="data:image/webp;base64,${photo}" alt=""></div>
<div class="shade"></div>
<div class="content">
  <div class="brand"><i></i>UNBROKEN</div>
  <div>
    <div class="kicker">Персональные тренировки · Уфа</div>
    <h1><span>Удар.</span><span>Защита.</span><span class="red">Характер.</span></h1>
  </div>
  <div class="facts">
    <div><b>1 500 ₽</b><span>первая тренировка</span></div><div class="divider"></div>
    <div><b>60–70 мин</b><span>длительность</span></div><div class="divider"></div>
    <div><b>5,0</b><span>94 отзыва на Авито</span></div>
  </div>
</div>
</body></html>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'dark' });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: 'public/og-cover.jpg', type: 'jpeg', quality: 88 });
await browser.close();
console.log('Wrote public/og-cover.jpg');
