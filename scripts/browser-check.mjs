// Plays the built game in a headless browser and fails if anything logs an error or does not respond.
// Six visits, three at a time: the menus, every slot machine, the live games, two tours of the floors, and a run that ends.
// Screenshots go to scripts/shots: look at them.
// Run with:  npm run build  then  npm run check:browser   (only some visits: node scripts/browser-check.mjs live menus)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const PORT = 4179;
const URL = `http://localhost:${PORT}/loot-loot-spinn/`;
mkdirSync('scripts/shots', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const need = (ok, what) => { if (!ok) throw new Error(what); };

// the playing bot, bundled so it can be dropped into the page
const out = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: 'scripts/browser-bot.ts', formats: ['iife'], name: 'bb' } } });
const BOT = (Array.isArray(out) ? out[0] : out).output[0].code;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
let browser;

async function launch() {
  for (const o of [{ channel: 'msedge' }, { channel: 'chrome' }, { executablePath: '/opt/pw-browsers/chromium' }]) {
    if (o.executablePath && !existsSync(o.executablePath)) continue;
    try { return await chromium.launch(o); } catch { /* try the next one */ }
  }
  throw new Error('No Edge, Chrome or Chromium found on this computer');
}

/** One visitor with a browser of their own (nothing saved). Nothing is ever really sent to the feedback form. */
async function visit(name, play) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const sent = [];
  await page.route('https://docs.google.com/**', (r) => { sent.push(r.request().postData() ?? ''); return r.fulfill({ status: 200, body: '' }); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.stack ?? e}`));
  const world = (fn, arg) => page.evaluate(`(${fn})(window.__lls.world(), ${JSON.stringify(arg ?? null)})`);
  const until = async (fn, what, arg, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await (typeof fn === 'string' ? page.evaluate(fn) : world(fn, arg))) return; await sleep(80); } await shot('FAILED'); throw new Error(`waited too long for: ${what}`); };
  const shot = (n) => page.screenshot({ path: `scripts/shots/${name}-${n}.png` });
  const start = async (who = 'kenny') => { await page.evaluate(`window.__lls.start('${who}')`); await until("window.__lls.game.scene.isActive('Game') && !!window.__lls.world()", 'the game to start'); await sleep(500); };
  const floor = async (i, theme) => { await page.evaluate(`window.__lls.enterFloor(${i}${theme ? `, '${theme}'` : ''})`); await beat(4); };
  // a computer with no graphics card draws only a few pictures a second: wait for pictures, not for the clock
  const beat = async (n = 2) => { const f = 'window.__lls.game.loop.frame', a = await page.evaluate(f); for (let i = 0; i < 400 && (await page.evaluate(f)) < a + n; i++) await sleep(25); };
  const press = async (k) => { await page.keyboard.down(k); await beat(); await page.keyboard.up(k); await beat(); };
  const click = async (x, y) => { await page.mouse.move(x, y); await beat(); await page.mouse.down(); await beat(); await page.mouse.up(); await beat(3); };
  try {
    await page.goto(name === 'menus' ? URL : `${URL}?fast`); // the menus at full sharpness, the rest quicker
    await until('!!window.__lls', 'the page to load'); await sleep(900);
    await play({ page, sent, world, until, shot, start, floor, press, click, beat });
    console.log(`ok   ${name}`);
  } catch (e) { errors.push(`${name}: ${e.message}`); console.log(`FAIL ${name}: ${e.message}`); await shot('FAILED').catch(() => {}); }
  await page.close();
}

const atMachine = (w, kind) => {
  const p = w.players[0], s = w.floor.props.find((q) => q.machine);
  w.enemies.length = 0; p.menu = null; p.picks = [];
  Object.assign(s.machine, { kind, bet: 0, free: 0, heat: 0, hot: 0, golden: false, stake: 0, doubled: 0, phase: 'idle', show: null, msg: '', busy: 0, canHold: false });
  p.x = s.x; p.y = s.y + 50; p.chips = 20000;
};
const god = (w) => { const p = w.players[0]; p.maxHp = p.hp = 1e5; };
const intoRoom = (w) => { const b = w.floor.bossRoom, p = w.players[0]; p.maxHp = p.hp = 1e5; p.menu = null; p.picks = []; p.x = b.doorX; p.y = b.doorY - 150; };

const VISITS = {
  // the story, the title, the feedback box, moving about, the pause screen
  async menus({ page, sent, world, until, shot, press, click, beat }) {
    await shot('1-story');
    await press('Escape'); await until("window.__lls.game.scene.getScene('Title').phase === 'ready'", 'the landing in the trash'); await sleep(1200); await beat(6); await shot('2-title');
    if (await page.evaluate('window.__lls.feedbackReady()')) {
      await click(90, 31);
      need(await page.evaluate('window.__lls.feedbackOpen()'), 'the title FEEDBACK button did not open the box');
      await page.keyboard.type('wasd 123 the slots are fun'); await shot('3-feedback');
      need(await page.evaluate('window.__lls.game.scene.isActive("Title")'), 'typing feedback started the game');
      await page.click('.fb-send'); await until('!window.__lls.feedbackOpen()', 'the feedback box to close');
      need(sent.length === 1 && sent[0].includes('wasd+123+the+slots+are+fun'), 'feedback was not sent: ' + JSON.stringify(sent));
    }
    for (const k of ['2', '1']) { await press(k); await until("window.__lls.game.scene.getScene('Title').phase === 'ready'", `picking character ${k}`); }
    await press(' '); await until("window.__lls.game.scene.isActive('Game')", 'SPACE to start the game'); await sleep(700); await shot('4-floor-1');
    await world((w) => { w.enemies.length = 0; });
    const x0 = await world((w) => w.players[0].x);
    await page.mouse.move(900, 200); await page.keyboard.down('d'); await page.mouse.down(); await sleep(700); await beat(8); await press('Shift'); await beat(3); await page.mouse.up(); await page.keyboard.up('d');
    need((await world((w) => w.players[0].x)) > x0 + 60, 'D did not move the player');
    need((await world((w) => w.players[0].shots)) > 0, 'the mouse did not shoot');
    const chips = await world((w) => w.players[0].chips);
    await page.mouse.down({ button: 'right' }); await sleep(500); await beat(5); await page.mouse.up({ button: 'right' }); await beat(4);
    need((await world((w) => w.players[0].chips)) < chips, 'right click did not throw a chip');
    await press('Tab'); await sleep(300); await shot('5-pause');
    need(await page.evaluate('window.__lls.paused()'), 'Tab did not pause');
    if (await page.evaluate('window.__lls.feedbackReady()')) {
      await click(640, 636);
      need(await page.evaluate('window.__lls.feedbackOpen()'), 'the pause SEND FEEDBACK button did not open the box');
      await page.keyboard.type('p tab e q'); await page.keyboard.press('Escape'); await beat(4);
      need(!(await page.evaluate('window.__lls.feedbackOpen()')), 'Esc did not close the feedback box');
      need(await page.evaluate('window.__lls.paused()'), 'typing feedback unpaused the game');
    }
    await press('Escape'); await sleep(250); need(!(await page.evaluate('window.__lls.paused()')), 'Esc did not unpause');
  },
  // play every machine with the keyboard, the way a player does
  async machines({ world, until, shot, start, press, beat }) {
    await start();
    for (const kind of ['sevens', 'gunsmith', 'buffet', 'plinko', 'wheel', 'bells', 'vault']) {
      await world(atMachine, kind); await sleep(300); await beat(3);
      await press('e'); await until((w) => w.players[0].menu?.kind === 'machine', `E to open ${kind}`); await sleep(500); await shot(`${kind}-1`);
      await press('f'); await until((w) => w.floor.props.find((q) => q.machine).machine.phase !== 'idle', `F to spin ${kind}`); await sleep(1200); await shot(`${kind}-2`);
      if (await world((w) => w.floor.props.find((q) => q.machine).machine.phase === 'spin')) await press('f');
      await until((w) => ['result', 'offer'].includes(w.floor.props.find((q) => q.machine).machine.phase), `${kind} to finish`); await sleep(500); await shot(`${kind}-3`);
      if (kind === 'gunsmith') { await press('1'); await until((w) => w.floor.props.find((q) => q.machine).machine.phase !== 'offer', '1 to keep the gun'); }
      if (kind === 'sevens') { await until((w) => w.players[0].picks.length > 0, 'the first spin to win a charm'); await until("window.__lls.game.scene.getScene('Game').pickAge > 1", 'the prize to be shown', null, 30000); await shot('pick'); await press('1'); await until((w) => Object.keys(w.players[0].charms).length === 1, '1 to pick the charm'); }
    }
  },
  // the three games you play with your hands
  async live({ world, until, shot, start, press, click, beat }) {
    await start();
    for (const kind of ['dumpster', 'getaway', 'rats']) {
      await world(atMachine, kind); await sleep(300); await beat(3); await shot(`${kind}-0`);
      await press('e'); await until((w) => w.players[0].menu?.kind === 'machine', `E to open ${kind}`); await sleep(500); await shot(`${kind}-1`);
      if (kind === 'rats') await press('3');
      await press('f'); await until((w) => w.floor.props.find((q) => q.machine).machine.phase === 'spin', `F to start ${kind}`);
      const chips = await world((w) => w.players[0].chips);
      if (kind === 'dumpster') {
        await world((w) => { const s = w.floor.props.find((q) => q.machine).machine.show; s.bags = s.bags.map((_, i) => (i < 9 ? 'clean' : i < 14 ? 'coon' : 'clean')); s.bags[2] = 'charm'; });
        await click(384, 177); await click(512, 177); await click(640, 177); await shot(`${kind}-2`);
        need((await world((w) => w.floor.props.find((q) => q.machine).machine.show.open.length)) === 3, 'clicking three bags did not dig three bags');
        await press('f');
      } else if (kind === 'getaway') {
        await world((w) => { const m = w.floor.props.find((q) => q.machine).machine; m.show.crash = 20; m.busy = m.busyMax = 1 + Math.log(20) / 0.26; });
        await until((w) => { const m = w.floor.props.find((q) => q.machine).machine; return m.busyMax - m.busy > 4.5; }, 'the car to get going'); await shot(`${kind}-2`); await press('f');
      } else {
        await until((w) => { const s = w.floor.props.find((q) => q.machine).machine.show; return s.rats[2].sniff > 0.3 || s.winner >= 0; }, 'DAD to stop and sniff'); await shot(`${kind}-2`); await press('f');
      }
      await until((w) => w.floor.props.find((q) => q.machine).machine.phase === 'result', `${kind} to finish`); await beat(6); await shot(`${kind}-3`);
      if (kind !== 'rats') need((await world((w) => w.players[0].chips)) > chips, `${kind} did not pay`);
      await world((w) => { w.players[0].picks = []; }); await sleep(2200); await beat(4); await shot(`${kind}-4`);
      await world((w) => { const s = w.floor.props.find((q) => q.machine).machine; s.stake = 0; });
      if (kind === 'getaway') { // and once the other way
        await press('f'); await until((w) => w.floor.props.find((q) => q.machine).machine.phase === 'spin', 'a second drive');
        await world((w) => { const m = w.floor.props.find((q) => q.machine).machine; m.show.crash = 1.5; m.busy = m.busyMax = 1 + Math.log(1.5) / 0.26; });
        await until((w) => w.floor.props.find((q) => q.machine).machine.phase === 'result', 'the cops'); await beat(4); await shot(`${kind}-5`);
      }
    }
  },
  async floorsA(v) { await tour(v, [[0, 'casino'], [1, 'gift'], [2, 'spa'], [3, 'drag'], [5, 'highlimit']]); },
  async floorsB(v) { await tour(v, [[6, 'clinic'], [7, 'magic'], [8, 'vault'], [9, 'penthouse'], [13, 'drag']]); },
  // the rest floor and its ride, the roof, then an ending of each kind, with the bot at the controls in between
  async run({ page, world, until, shot, start, floor, press, beat }) {
    await start('jimmy'); await page.addScriptTag({ content: BOT });
    await page.evaluate('window.__bot.take(0.9, true, 5)');
    need(await page.evaluate('window.__bot.run(90)'), 'the run ended early'); await shot('1-bot'); await page.evaluate('window.__bot.release()');
    await start('jimmy'); await floor(4); await sleep(700); await shot('2-rest');
    await world((w) => { const p = w.players[0], s = w.floor.props.find((q) => q.kind === 'coaster'); p.x = s.x; p.y = s.y + 50; }); await beat(3);
    await press('e'); await until((w) => !!w.floor.coaster, 'E to board the coaster'); await page.mouse.move(900, 300); await page.mouse.down(); await sleep(5000); await page.mouse.up(); await shot('3-coaster');
    await world((w) => { w.floor.coaster.score = 40000; w.floor.coaster.dist = w.floor.coaster.length - 40; }); await until((w) => !w.floor.coaster && w.players[0].picks.length === 3, 'the ride to pay out', null, 30000); await sleep(900); await beat(5); await shot('4-prize');
    await floor(10); await world((w) => { const p = w.players[0], s = w.floor.props.find((q) => q.kind === 'elevator'); p.picks = []; p.x = s.x; p.y = s.y + 50; }); await beat(3);
    await press('e'); await until((w) => w.players[0].menu?.kind === 'elevator', 'E to open the elevator'); await sleep(500); await shot('5-roof');
    await press('1'); await until("window.__lls.game.scene.isActive('End')", 'cashing out to win'); await sleep(1800); await beat(12); await shot('6-won');
    await press(' '); await until("window.__lls.game.scene.isActive('Game')", 'SPACE to go again'); await sleep(500);
    await world((w) => { const p = w.players[0]; p.hp = 0; p.dead = true; w.status = 'lost'; w.endT = 0.5; }); await until("window.__lls.game.scene.isActive('End')", 'dying to end the run'); await sleep(1800); await beat(12); await shot('7-lost');
    await press('c'); await until("window.__lls.game.scene.isActive('Title')", 'C to change character');
  },
};
async function tour({ page, world, shot, start, floor, until }, list) {
  await start('slick'); await page.addScriptTag({ content: BOT });
  for (const [i, theme] of list) {
    await floor(i, theme); await world(god);
    await page.evaluate('window.__bot.take(0.9, true, 3)'); await page.evaluate('window.__bot.run(12)'); await sleep(300); await shot(`${i + 1}-${theme}`);
    await world(intoRoom); await until((w) => w.floor.bossAwake, `the ${theme} boss to wake up`);
    await page.evaluate('window.__bot.run(5)'); await sleep(300); await shot(`${i + 1}-${theme}-boss`);
    await page.evaluate('window.__bot.run(12)'); await sleep(300); await shot(`${i + 1}-${theme}-boss2`);
  }
}

try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  browser = await launch();
  // three at a time
  const todo = ['run', 'floorsA', 'floorsB', 'machines', 'live', 'menus'].filter((n) => !process.argv[2] || process.argv.slice(2).includes(n)).map((n) => [n, VISITS[n]]);
  await Promise.all([1, 2, 3].map(async () => { while (todo.length) await visit(...todo.shift()); }));
} catch (e) { errors.push(String(e.stack ?? e)); } finally { await browser?.close(); server.kill(); }
if (errors.length) { console.error('BROWSER CHECK FAILED\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
console.log('Browser check passed. Screenshots are in scripts/shots');
