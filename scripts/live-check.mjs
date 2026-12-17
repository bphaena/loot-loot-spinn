// Opens the published game and checks it starts with no errors.  Run with: node scripts/live-check.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const URL = 'https://bphaena.github.io/loot-loot-spinn/';
mkdirSync('scripts/shots', { recursive: true });
let browser;
try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const res = await page.goto(URL);
await new Promise((r) => setTimeout(r, 2500));
await page.mouse.click(640, 360);
await new Promise((r) => setTimeout(r, 2000));
const ok = await page.evaluate('!!(window.__lls && window.__lls.world && window.__lls.world().players[0].chips === 500)');
await page.screenshot({ path: 'scripts/shots/live.png' });
await browser.close();
console.log(`HTTP ${res.status()}, game running: ${ok}, errors: ${errors.length ? errors.join(' | ') : 'none'}`);
process.exit(ok && !errors.length ? 0 : 1);
