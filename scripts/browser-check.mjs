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

  const god = () => world((w) => { const p = w.players[0]; p.maxHp = 100000; p.hp = 100000; });
  const intoRoom = () => world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY - 150; });

  // move, dash, parry, shoot, throw chips
  await page.mouse.move(900, 200);
  await page.keyboard.down('d'); await page.mouse.down(); await sleep(600);
  await page.keyboard.press('Shift'); await sleep(60); await shot('3-dash');
  await sleep(500); await page.mouse.up(); await page.keyboard.up('d');
  await page.keyboard.press('Space'); await sleep(60); await shot('4-parry-ring');
  await page.mouse.down({ button: 'right' }); await sleep(800); await page.mouse.up({ button: 'right' });
  // a second gun: pick it up, look at the pause / loadout screen, switch
  await world((w) => { const p = w.players[0]; const src = w.enemies[0]; w.pickups.push({ id: 99001, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, age: 1, dead: false, gear: { id: 99002, baseId: 'rail', rarity: 5, slots: ['vampire', 'lucky', null], rolls: { damage: 1.2, fireRate: 1, magSize: 1, reloadTime: 1.1 }, featureLevel: 1, durability: 80, mag: 4, reserve: 28, lockSlots: [false, false, false], lockLines: [] } }); void src; });
  await sleep(300); await shot('5-gun-on-floor');
  await page.keyboard.press('e'); await sleep(300);
  await page.keyboard.press('Tab'); await sleep(300); await shot('6-pause-loadout');
  if (!(await page.evaluate('window.__lls.paused()'))) throw new Error('Tab did not pause');
  await page.keyboard.press('Escape'); await sleep(200);
  if (await page.evaluate('window.__lls.paused()')) throw new Error('Esc did not unpause');
  await page.mouse.down(); await sleep(1000); await shot('7-rail-charging'); await page.mouse.up(); await sleep(200);
  await page.keyboard.press('q'); await sleep(400);
  // walk up to a pack to see a fight
  await god();
  await world((w) => { const e = w.enemies.find((x) => !x.bossRoom && x.type === 'dealer') ?? w.enemies.find((x) => !x.bossRoom && x.type !== 'security'); const p = w.players[0]; p.x = e.x; p.y = e.y + 220; });
  await page.mouse.move(640, 200); await page.mouse.down(); await sleep(3200); await shot('8-fight'); await page.mouse.up();
  // the boss room: outside the door, then inside with the door sealed
  await world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY + 200; });
  await sleep(900); await shot('9-boss-room-door');
  await intoRoom();
  await page.mouse.move(640, 150); await page.mouse.down(); await sleep(2500); await shot('10-groom'); await page.mouse.up();
  await world((w) => { const g = w.enemies.find((e) => e.type === 'groom'); g.hp = g.maxHp * 0.4; g.atk = 2; g.cd = 0; });
  await sleep(2600); await shot('11-groom-spin');
  await world((w) => { for (const e of w.enemies) if (e.bossRoom) e.hp = 1; });
  await page.mouse.down(); await sleep(5000); await page.mouse.up();
  await world((w) => { for (const e of w.enemies) if (e.bossRoom) { e.x = w.players[0].x; e.y = w.players[0].y - 60; e.hp = 1; } });
  await page.mouse.move(640, 300); await page.mouse.down(); await sleep(2500); await page.mouse.up(); await shot('12-room-cleared');
  // bathroom + slot machine with locks
  await world((w) => { const s = w.floor.props.find((q) => q.kind === 'slot'); const p = w.players[0]; p.x = s.x + 30; p.y = s.y + 48; p.chips = 20000; });
  await sleep(600);
  await page.keyboard.press('q'); await sleep(400);
  await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('1'); await page.keyboard.press('7'); await sleep(200); await shot('13-slot-locks');
  await page.keyboard.press('f'); await sleep(900); await shot('14-slot-spinning');
  await sleep(1600); await page.keyboard.press('e');

  // Speed Dealer
  await page.evaluate('window.__lls.enterFloor(1)'); await sleep(800); await god(); await intoRoom();
  await page.mouse.move(640, 150); await sleep(4500); await shot('15-speed-dealer');
  await world((w) => { const b = w.enemies.find((e) => e.type === 'speeddealer'); b.atk = 3; b.cd = 0; b.state = 'chase'; });
  await sleep(2200); await shot('16-speed-dealer-shuffle');

  // Big Pharma: spells, then the giant with lasers
  await page.evaluate('window.__lls.enterFloor(2)'); await sleep(800); await god(); await intoRoom();
  await sleep(5200); await shot('17-big-pharma');
  await world((w) => { const b = w.enemies.find((e) => e.type === 'bigpharma'); b.hp = b.maxHp * 0.45; });
  await sleep(4300); await shot('18-big-pharma-lasers');
  // stand behind a mirror with him on the other side: the next laser bounces back
  await world((w) => { const m = w.floor.mirrors[0], b = w.enemies.find((e) => e.type === 'bigpharma'), p = w.players[0]; w.beams.length = 0; p.x = (m.tx + 0.5) * 48; p.y = (m.ty + 0.5) * 48 - 60; b.x = p.x; b.y = p.y + 330; b.state = 'chase'; b.atk = 0; b.cd = 0; b.buffT = 99; });
  await sleep(700); await shot('18b-mirror-ready');
  let bounced = false;
  for (let i = 0; i < 40 && !bounced; i++) { await sleep(100); bounced = await page.evaluate('window.__lls.world().floor.mirrors[0].cd > 0'); }
  if (!bounced) throw new Error('The mirror did not bounce the laser back');
  await shot('18c-mirror-reflect');

  // Pit Boss
  await page.evaluate('window.__lls.enterFloor(3)'); await sleep(800); await god(); await intoRoom();
  await page.mouse.move(640, 150); await page.mouse.down(); await sleep(3500); await shot('19-pit-boss'); await page.mouse.up();
  await page.mouse.down({ button: 'right' }); await sleep(1100); await shot('20-pit-boss-counter'); await page.mouse.up({ button: 'right' });
  await world((w) => { const b = w.enemies.find((e) => e.type === 'pitboss'); b.state = 'rainWind'; b.stateT = 0; });
  await sleep(1100); await shot('21-pit-boss-rain');

  // rest floor: cashier and blackjack
  await page.evaluate('window.__lls.enterFloor(4)');
  await sleep(1200); await shot('22-rest-floor');
  await world((w) => { const c = w.floor.props.find((q) => q.kind === 'cashier'); const p = w.players[0]; p.x = c.x; p.y = c.y + 50; p.maxHp = 100; p.hp = 50; });
  await sleep(300); await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('1'); await sleep(300); await shot('23-cashier');
  await page.keyboard.press('e'); await sleep(300);
  await world((w) => { const c = w.floor.props.find((q) => q.kind === 'blackjack'); const p = w.players[0]; p.x = c.x; p.y = c.y + 56; });
  await sleep(300); await page.keyboard.press('e'); await sleep(300); await page.keyboard.press('x'); await page.keyboard.press('f'); await sleep(400);
  await page.keyboard.press('2'); await sleep(400); await shot('24-blackjack');
  await page.keyboard.press('e');

  // a late, biggest floor
  await page.evaluate('window.__lls.enterFloor(8)');
  await sleep(1500); await shot('25-floor-9');

  // the Ballers Club, then cash out
  await page.evaluate('window.__lls.enterFloor(9)');
  await sleep(4500); await shot('26-ballers-club');
  await world((w) => { const el = w.floor.props.find((q) => q.kind === 'elevator'); const p = w.players[0]; p.x = el.x; p.y = el.y + 50; });
  await sleep(400); await page.keyboard.press('e');
  await sleep(2500); await shot('27-win');
  await page.keyboard.press('Enter'); await sleep(1200);
  // die on purpose
  await world((w) => { const e = w.enemies.find((x) => !x.bossRoom && x.type === 'drunk') ?? w.enemies.find((x) => !x.bossRoom); w.players[0].hp = 1; w.players[0].x = e.x; w.players[0].y = e.y + 50; });
  await sleep(8000); await shot('28-death');
} catch (e) { errors.push('SCRIPT: ' + e); } finally {
  await browser?.close();
  server.kill();
}
if (errors.length) { console.error('BROWSER ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('Browser check passed: no console errors. Screenshots are in scripts/shots');
