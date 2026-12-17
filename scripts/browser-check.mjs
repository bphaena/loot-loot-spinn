// Loads the built game in a headless browser, plays a little on every floor,
// saves screenshots to scripts/shots and fails if the browser logs any error.
// Run with:  npm run build  then  npm run check:browser
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4179;
const URL = `http://localhost:${PORT}/loot-loot-spinn/`;
mkdirSync('scripts/shots', { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
let browser;
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = (name) => page.screenshot({ path: `scripts/shots/${name}.png` });
  const world = (fn) => page.evaluate(`(${fn})(window.__lls.world())`);

  await page.goto(URL);
  await sleep(1500);
  await shot('1-title');
  await page.mouse.click(640, 360);
  await sleep(1500);
  await shot('2-casino-start');

  // move, jump, shoot, throw chips
  await page.mouse.move(900, 200);
  await page.keyboard.down('w'); await page.mouse.down(); await sleep(1200);
  await page.keyboard.press('Space'); await sleep(300);
  await page.mouse.up(); await page.keyboard.up('w');
  await page.mouse.down({ button: 'right' }); await sleep(800); await shot('3-chip-windup'); await page.mouse.up({ button: 'right' });
  await sleep(400);
  // stand next to the party to see a fight
  await world((w) => { const g = w.enemies.find((e) => e.type === 'groom'); const p = w.players[0]; p.x = g.x; p.y = g.y + 230; p.hp = 100; });
  await page.mouse.move(640, 200); await page.mouse.down(); await sleep(2500); await shot('4-fight'); await page.mouse.up();
  // bathroom + slot machine
  await world((w) => { const s = w.floor.props.find((q) => q.kind === 'slot'); const p = w.players[0]; p.x = s.x + 30; p.y = s.y + 48; p.hp = 100; p.chips = 2000; });
  await sleep(600); await shot('5-bathroom');
  await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('f'); await sleep(900); await shot('6-slot-spinning');
  await sleep(1600); await shot('7-slot-done');
  await page.keyboard.press('e');

  // rest floor + cashier
  await page.evaluate('window.__lls.enterFloor(1)');
  await sleep(1200); await shot('8-rest-floor');
  await world((w) => { const c = w.floor.props.find((q) => q.kind === 'cashier'); const p = w.players[0]; p.x = c.x; p.y = c.y + 50; p.hp = 50; });
  await sleep(300); await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('1'); await sleep(300); await shot('9-cashier');
  await page.keyboard.press('e');

  // boss floor
  await page.evaluate('window.__lls.enterFloor(2)');
  await sleep(600);
  await page.mouse.move(640, 150); await page.keyboard.down('w'); await page.mouse.down(); await sleep(3500); await shot('10-boss');
  await page.mouse.up(); await page.keyboard.up('w');
  await page.mouse.down({ button: 'right' }); await sleep(1100); await shot('11-boss-counter'); await page.mouse.up({ button: 'right' });
  await world((w) => { const b = w.enemies[0]; b.hp = 1; b.state = 'chase'; const p = w.players[0]; p.hp = 100; p.x = b.x; p.y = b.y + 120; });
  await page.mouse.move(640, 250); await page.mouse.down(); await sleep(1500); await page.mouse.up();
  await sleep(3500); await shot('12-win');
  await page.keyboard.press('Enter'); await sleep(1200);
  // die on purpose
  await world((w) => { w.players[0].hp = 1; const g = w.enemies.find((e) => e.type === 'groom'); w.players[0].x = g.x; w.players[0].y = g.y + 60; });
  await sleep(6000); await shot('13-death');
} catch (e) { errors.push('SCRIPT: ' + e); } finally {
  await browser?.close();
  server.kill();
}
if (errors.length) { console.error('BROWSER ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('Browser check passed: no console errors. Screenshots are in scripts/shots');
