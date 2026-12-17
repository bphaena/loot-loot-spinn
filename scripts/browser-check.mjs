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
  // walk up to a pack to see a fight
  await world((w) => { const e = w.enemies.find((x) => !x.bossRoom && x.type !== 'security'); const p = w.players[0]; p.x = e.x; p.y = e.y + 200; p.hp = 100; });
  await page.mouse.move(640, 200); await page.mouse.down(); await sleep(2500); await shot('4-fight'); await page.mouse.up();
  // the boss room door, then inside
  await world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY + 200; p.hp = 100; });
  await sleep(900); await shot('5-boss-room-door');
  await world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY - 60; p.hp = 100; });
  await page.mouse.move(640, 150); await page.mouse.down(); await sleep(2500); await shot('6-groom-room'); await page.mouse.up();
  await world((w) => { for (const e of w.enemies) if (e.bossRoom) e.hp = 1; w.players[0].hp = 100; });
  await page.mouse.down(); await sleep(4000); await page.mouse.up(); await shot('7-room-cleared');
  // bathroom + slot machine
  await world((w) => { const s = w.floor.props.find((q) => q.kind === 'slot'); const p = w.players[0]; p.x = s.x + 30; p.y = s.y + 48; p.hp = 100; p.chips = 2000; });
  await sleep(600); await shot('8-bathroom');
  await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('f'); await sleep(900); await shot('9-slot-spinning');
  await sleep(1600); await page.keyboard.press('e');

  // first Pit Boss floor
  await page.evaluate('window.__lls.enterFloor(3)');
  await sleep(800);
  await world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY - 60; p.hp = 100; });
  await page.mouse.move(640, 150); await page.mouse.down(); await sleep(3500); await shot('10-pit-boss'); await page.mouse.up();
  await page.mouse.down({ button: 'right' }); await sleep(1100); await shot('11-pit-boss-counter'); await page.mouse.up({ button: 'right' });

  // rest floor: cashier and blackjack
  await page.evaluate('window.__lls.enterFloor(4)');
  await sleep(1200); await shot('12-rest-floor');
  await world((w) => { const c = w.floor.props.find((q) => q.kind === 'cashier'); const p = w.players[0]; p.x = c.x; p.y = c.y + 50; p.hp = 50; });
  await sleep(300); await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('1'); await sleep(300); await shot('13-cashier');
  await page.keyboard.press('e'); await sleep(300);
  await world((w) => { const c = w.floor.props.find((q) => q.kind === 'blackjack'); const p = w.players[0]; p.x = c.x; p.y = c.y + 56; });
  await sleep(300); await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('x'); await page.keyboard.press('f'); await sleep(400); await shot('14-blackjack-hand');
  await page.keyboard.press('2'); await sleep(400); await shot('15-blackjack-result');
  await page.keyboard.press('e');

  // a late, biggest floor
  await page.evaluate('window.__lls.enterFloor(8)');
  await sleep(1500); await shot('16-floor-9');

  // the Ballers Club, then cash out
  await page.evaluate('window.__lls.enterFloor(9)');
  await sleep(4500); await shot('17-ballers-club');
  await world((w) => { const el = w.floor.props.find((q) => q.kind === 'elevator'); const p = w.players[0]; p.x = el.x; p.y = el.y + 50; });
  await sleep(400); await shot('18-cash-out'); await page.keyboard.press('e');
  await sleep(2500); await shot('19-win');
  await page.keyboard.press('Enter'); await sleep(1200);
  // die on purpose
  await world((w) => { const e = w.enemies.find((x) => !x.bossRoom && x.type === 'drunk') ?? w.enemies[0]; w.players[0].hp = 1; w.players[0].x = e.x; w.players[0].y = e.y + 50; });
  await sleep(7000); await shot('20-death');
} catch (e) { errors.push('SCRIPT: ' + e); } finally {
  await browser?.close();
  server.kill();
}
if (errors.length) { console.error('BROWSER ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('Browser check passed: no console errors. Screenshots are in scripts/shots');
