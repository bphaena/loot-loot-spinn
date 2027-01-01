// Everything that covers the game and is not a slot machine: prizes, the cashier, blackjack, the elevator, pause.
// Each function draws one screen for this frame and adds whatever was clicked to `out`.

import { BLACKJACK, CASHIER, DASH, LAP } from '../data/balance';
import { charmColor, charmLabel, CHARMS } from '../data/charms';
import { CLASSES } from '../data/classes';
import { THEMES } from '../data/floors';
import { RARITIES, rarityInk } from '../data/rarities';
import { ruleById } from '../data/rules';
import { CORE_PARTS, partPower, PARTS, SLOT_NAMES, WEAPON_BASES } from '../data/weapons';
import { currentBet, handValue } from '../sim/blackjack';
import { charmCount, gunStats, has } from '../sim/charms';
import { effectiveStats, gearName, gunPower } from '../sim/gear';
import { cashierPrice } from '../sim/sim';
import type { Action, Gear, Part, Pick, PickOption, Player, World } from '../sim/types';
import { css, Ui } from './ui';

const W = 1280, H = 720;
export const gunKey = (g: Gear) => `gun_${g.baseId}${g.rarity === 8 ? '_chippy' : ''}`;
export const gunTint = (g: Gear) => (g.rarity === 8 ? 0xffffff : g.rarity === 7 ? 0x4a3a6a : RARITIES[g.rarity].color);

/** One line per part: icon, name, what it does. Returns the height used. */
function partRows(u: Ui, x: number, y: number, w: number, parts: (Part | null)[], size = 12): number {
  let h = 0;
  parts.forEach((q) => {
    if (!q) return;
    const d = PARTS[q.id];
    u.image(x + 12, y + h + 13, `icon_${d.icon}`, 1.5);
    u.text(x + 30, y + h, d.name, size, css(rarityInk(q.rarity)));
    h += size * 1.15 + u.wrap(x + 30, y + h + size * 1.15, w - 34, d.desc(partPower(q.rarity)), size - 1.5, '#d8d0e8') + 4;
  });
  return h;
}

// ------------------------------------------------------------------ PICK ONE OF THREE

export function drawPick(u: Ui, time: number, age: number, p: Player, pick: Pick, out: Action[]): void {
  u.rect(0, 0, W, H, 0x05030a, 0.8);
  const g = u.g;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + time / 3000; g.fillStyle(0xffd23e, 0.05).fillTriangle(640, 340, 640 + Math.cos(a) * 1000, 340 + Math.sin(a) * 1000, 640 + Math.cos(a + 0.13) * 1000, 340 + Math.sin(a + 0.13) * 1000); }
  u.loud(640, 62, pick.title, pick.title.length > 30 ? 38 : 50, '#ffd23e').setScale(1 + Math.max(0, 0.25 - age) * 1.4);
  const n = pick.options.length, cw = 350, gap = 26, x0 = 640 - (n * cw + (n - 1) * gap) / 2, y = 112, h = 486;
  pick.options.forEach((o, i) => {
    const k = Math.min(1, Math.max(0, (age - i * 0.07) / 0.18)), flip = Math.max(0.03, k), x = x0 + i * (cw + gap) + (cw * (1 - flip)) / 2, w = cw * flip;
    const hot = u.over(x, y, w, h), col = optionColor(o);
    if (hot) { u.glow(x + w / 2, y + h / 2, 330, col, 0.35); }
    u.rect(x, y - (hot ? 8 : 0), w, h, 0x140c20, 0.98); u.rect(x, y - (hot ? 8 : 0), w, 10, col); u.frame(x, y - (hot ? 8 : 0), w, h, col, hot ? 6 : 3);
    if (k < 1) return;
    card(u, time, x, y - (hot ? 8 : 0), cw, h, o, p);
    u.rect(x + 20, y + h - 52 - (hot ? 8 : 0), cw - 40, 40, hot ? col : 0x2b1d3a); u.text(x + cw / 2, y + h - 32 - (hot ? 8 : 0), `[${i + 1}] TAKE THIS`, 18, '#ffffff', 0.5, 0.5);
    if (hot && u.click) out.push({ type: 'pick', index: i });
  });
  if (u.button(490, 620, 300, 44, `[4] none of these: ${pick.chips} chips`, true, 0x8a7aa0, 14)) out.push({ type: 'pick', index: 3 });
  if (p.picks.length > 1) u.text(640, 682, `${p.picks.length - 1} more to open after this one`, 14, '#9aff6a', 0.5, 0.5);
}
function optionColor(o: PickOption): number { return o.kind === 'charm' ? charmColor(CHARMS[o.id]) : o.kind === 'gun' ? rarityInk(o.gear.rarity) : o.kind === 'part' ? rarityInk(o.part.rarity) : 0xffd23e; }

function card(u: Ui, time: number, x: number, y: number, w: number, h: number, o: PickOption, p: Player): void {
  const cx = x + w / 2, bob = Math.sin(time / 300 + x) * 4;
  if (o.kind === 'charm') {
    const d = CHARMS[o.id], own = has(p, o.id);
    u.text(cx, y + 28, charmLabel(d), 14, css(charmColor(d)), 0.5, 0.5);
    u.glow(cx, y + 120, 90, charmColor(d), 0.5); u.image(cx, y + 120 + bob, `icon_${d.icon}`, 8);
    u.loud(cx, y + 216, d.name, d.name.length > 18 ? 24 : 30, '#ffffff');
    u.wrap(cx, y + 244, w - 36, d.desc, 18, '#ffe88a', 0.5);
    u.wrap(cx, y + 342, w - 44, `"${d.joke}"`, 13, '#a898c0', 0.5);
    u.text(cx, y + h - 72, own ? `you have ${own}: they stack` : 'charm: works forever', 12, own ? '#9aff6a' : '#8878a0', 0.5, 0.5);
  } else if (o.kind === 'gun') {
    const g = o.gear, ink = rarityInk(g.rarity), now = gunPower(p.weapon), pw = gunPower(g), b = WEAPON_BASES[g.baseId];
    u.text(cx, y + 28, `${RARITIES[g.rarity].name.toUpperCase()} GUN`, 14, css(ink), 0.5, 0.5);
    u.glow(cx, y + 86, 90, ink, 0.45); u.image(cx, y + 86 + bob, gunKey(g), 8, gunTint(g));
    u.loud(cx, y + 142, b.name, 28, '#ffffff');
    const hh = u.wrap(cx, y + 162, w - 28, b.blurb, 12, '#d8d0e8', 0.5);
    u.text(cx, y + 174 + hh, `POWER ${Math.round(pw)}   (yours: ${Math.round(now)})`, 15, pw >= now ? '#9aff6a' : '#ffb08a', 0.5, 0.5);
    partRows(u, x + 14, y + 190 + hh, w - 28, g.parts, 12);
  } else if (o.kind === 'part') {
    const d = PARTS[o.part.id], old = p.weapon.parts[o.slot], ink = rarityInk(o.part.rarity);
    u.text(cx, y + 28, `${RARITIES[o.part.rarity].name.toUpperCase()} ${SLOT_NAMES[o.slot]}`, 14, css(ink), 0.5, 0.5);
    u.glow(cx, y + 120, 90, ink, 0.5); u.image(cx, y + 120 + bob, `icon_${d.icon}`, 8);
    u.loud(cx, y + 216, d.name, 28, '#ffffff'); u.wrap(cx, y + 244, w - 36, d.desc(partPower(o.part.rarity)), 17, '#ffe88a', 0.5);
    if (old) u.wrap(cx, y + 350, w - 36, `replaces ${PARTS[old.id].name} (${RARITIES[old.rarity].name}): ${PARTS[old.id].desc(partPower(old.rarity))}`, 12, '#a898c0', 0.5);
    u.text(cx, y + h - 72, 'goes straight onto the gun in your hands', 12, '#8878a0', 0.5, 0.5);
  } else {
    u.glow(cx, y + 150, 110, 0xffd23e, 0.5); u.image(cx, y + 150 + bob, 'icon_coin', 9); u.loud(cx, y + 270, `${o.n}`, 60, '#ffd23e'); u.text(cx, y + 320, 'CHIPS', 22, '#ffffff', 0.5, 0.5);
  }
}

// ------------------------------------------------------------------ CASHIER

export function drawCashier(u: Ui, w: World, p: Player, out: Action[]): void {
  const st = gunStats(p), X = 300, Y = 96, PW = 680, PH = 520;
  u.rect(0, 0, W, H, 0x05030a, 0.6); u.panel(X, Y, PW, PH, 0x35d455);
  u.loud(640, Y + 38, 'THE CASHIER', 40, '#35d455'); u.text(640, Y + 72, `You have ${p.chips} chips`, 18, '#ffd23e', 0.5, 0.5);
  const cost = (i: 'health' | 'ammo' | 'repair' | 'swap') => cashierPrice(w, p, i);
  const rows: [string, string, 'health' | 'ammo' | 'repair', boolean][] = [
    [`[1] Health +${CASHIER.healthAmount}: ${cost('health')} chips`, `HP ${Math.ceil(p.hp)}/${p.maxHp}`, 'health', p.chips >= cost('health') && p.hp < p.maxHp],
    [`[2] Ammo +${st.magSize * CASHIER.ammoMags} (both guns): ${cost('ammo')} chips`, `spare ammo ${p.reserve}`, 'ammo', p.chips >= cost('ammo')],
    [`[3] Repair gun: ${cost('repair')} chips`, `durability ${Math.round(p.weapon.durability)}%`, 'repair', p.weapon.durability < 100 && p.chips >= cost('repair')],
  ];
  rows.forEach(([label, info, item, ok], i) => {
    const by = Y + 96 + i * 54;
    if (u.button(X + 30, by, 430, 44, label, ok, 0x35d455)) out.push({ type: 'buy', item });
    u.text(X + 480, by + 22, info, 13, '#c8b8e0', 0, 0.5);
  });
  // trade parts between your two guns
  const a = p.weapon, b = p.stash;
  u.text(640, Y + 278, b ? `SWAP a part between your two guns: ${cost('swap')} chips each` : 'Carry a second gun and I can swap parts between them.', 14, '#ffffff', 0.5, 0.5);
  if (b) for (let i = 0; i < Math.min(a.parts.length, b.parts.length); i++) {
    const qa = a.parts[i], qb = b.parts[i], by = Y + 298 + i * 32;
    if (!qa || !qb) continue;
    u.image(X + 44, by + 13, `icon_${PARTS[qa.id].icon}`, 1.5); u.text(X + 62, by + 6, PARTS[qa.id].name, 13, css(rarityInk(qa.rarity)));
    if (u.button(X + 262, by, 156, 27, `◄ ${SLOT_NAMES[i].toLowerCase()} ►`, p.chips >= cost('swap'), 0x35d455, 12)) out.push({ type: 'swapPart', slot: i });
    u.image(X + 446, by + 13, `icon_${PARTS[qb.id].icon}`, 1.5); u.text(X + 464, by + 6, PARTS[qb.id].name, 13, css(rarityInk(qb.rarity)));
  }
  u.text(640, Y + PH - 16, '[E] close', 13, '#c8b8e0', 0.5, 0.5);
}

// ------------------------------------------------------------------ BLACKJACK

export function drawBlackjack(u: Ui, p: Player, out: Action[]): void {
  const h = p.bj, X = 290, Y = 84, PW = 700, PH = 520;
  u.rect(0, 0, W, H, 0x05030a, 0.6);
  u.g.fillStyle(0x7a4a1c, 1).fillRoundedRect(X - 14, Y - 14, PW + 28, PH + 28, 90); u.g.fillStyle(0x0f5a34, 1).fillRoundedRect(X, Y, PW, PH, 78); u.g.lineStyle(3, 0xffd23e, 0.5).strokeRoundedRect(X + 14, Y + 14, PW - 28, PH - 28, 66);
  u.loud(640, Y + 40, 'BLACKJACK', 40, '#ffd23e'); u.text(640, Y + 70, 'Closest to 21 wins. Dealer stands on 17. Blackjack pays 3 to 2.', 13, '#d8ffe0', 0.5, 0.5);
  const playing = !!h && h.phase === 'player';
  const cards = (list: number[], y: number, hideSecond: boolean) => {
    const x0 = 640 - (list.length * 66 - 8) / 2;
    list.forEach((c, i) => {
      const cx = x0 + i * 66;
      if (hideSecond && i === 1) { u.rect(cx, y, 58, 82, 0x9a1030); u.frame(cx, y, 58, 82, 0xffd23e, 3); u.loud(cx + 29, y + 41, '?', 34, '#ffd23e'); return; }
      const suit = Math.floor(c / 13), red = suit === 1 || suit === 2, ink = red ? '#ff5a5a' : '#ffffff';
      u.rect(cx, y, 58, 82, 0x1c1428); u.frame(cx, y, 58, 82, red ? 0xff5a5a : 0xffffff, 3);
      u.loud(cx + 29, y + 28, ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c % 13], 28, ink); u.text(cx + 29, y + 60, ['♠', '♥', '♦', '♣'][suit], 24, ink, 0.5, 0.5);
    });
  };
  if (h) {
    u.text(640, Y + 98, playing ? 'DEALER' : `DEALER: ${handValue(h.dealer)}`, 15, '#ffffff', 0.5, 0.5); cards(h.dealer, Y + 110, playing);
    u.text(640, Y + 212, `YOU: ${handValue(h.player)}`, 15, '#ffffff', 0.5, 0.5); cards(h.player, Y + 224, false);
    if (!playing) {
      const msg = { blackjack: `BLACKJACK! +${h.payout - h.bet}`, win: `YOU WIN! +${h.payout - h.bet}`, push: 'PUSH: bet returned', lose: `DEALER WINS. -${h.bet}`, bust: `BUST! -${h.bet}`, '': '' }[h.result];
      u.loud(640, Y + 334, msg, 34, h.result === 'lose' || h.result === 'bust' ? '#ff7a7a' : h.result === 'push' ? '#ffffff' : '#ffd23e');
    } else u.text(640, Y + 334, `On the table: ${h.bet} chips`, 18, '#ffd23e', 0.5, 0.5);
  } else u.text(640, Y + 200, 'Pick your bet and deal.', 22, '#ffffff', 0.5, 0.5);
  const act = (move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown') => out.push({ type: 'blackjack', move });
  const by = Y + 370;
  if (playing && h) {
    if (u.button(X + 60, by, 180, 52, '[1] HIT', true, 0xffd23e)) act('hit');
    if (u.button(X + 260, by, 180, 52, '[2] STAND', true, 0xffd23e)) act('stand');
    if (u.button(X + 460, by, 180, 52, '[3] DOUBLE', h.player.length === 2 && p.chips >= h.bet, 0xffd23e)) act('double');
  } else {
    const bet = currentBet(p);
    if (u.button(X + 60, by, 74, 52, '[A] −', p.bjBetIdx > 0, 0xffd23e)) act('betDown');
    u.loud(X + 216, by + 26, `BET ${bet}`, 30, '#ffd23e');
    if (u.button(X + 300, by, 74, 52, '[D] +', p.bjBetIdx < BLACKJACK.bets.length - 1, 0xffd23e)) act('betUp');
    if (u.button(X + 400, by, 240, 52, '[F] DEAL', p.chips >= bet, 0xffd23e)) act('deal');
  }
  u.text(640, Y + 450, `You have ${p.chips} chips`, 17, '#ffd23e', 0.5, 0.5); u.text(640, Y + 480, '[E] leave (walking away mid-hand counts as standing)', 12, '#d8ffe0', 0.5, 0.5);
}

// ------------------------------------------------------------------ ELEVATOR

export function drawElevator(u: Ui, time: number, w: World, out: Action[]): void {
  const f = w.floor, club = f.def.kind === 'club';
  u.rect(0, 0, W, H, 0x05030a, 0.72);
  if (club) {
    u.loud(640, 120, 'YOU BEAT THE HOUSE', 60, '#ffd23e');
    u.text(640, 172, `Your ten million is on the bar. The elevator still goes up, though.`, 18, '#ffffff', 0.5, 0.5);
    const c = (x: number, key: string, title: string, sub: string, col: number, pic: string): boolean => {
      const hot = u.over(x, 220, 440, 310); u.rect(x, 220, 440, 310, hot ? 0x2a1a40 : 0x140c20, 0.97); u.frame(x, 220, 440, 310, col, hot ? 6 : 3);
      u.glow(x + 220, 330, 90, col, 0.4); u.image(x + 220, 330 + Math.sin(time / 300 + x) * 5, pic, 8); u.loud(x + 220, 430, `[${key}] ${title}`, 34, css(col)); u.wrap(x + 220, 460, 390, sub, 14, '#ffffff', 0.5);
      return hot && u.click;
    };
    if (c(180, '1', 'CASH OUT', 'Take the money and roll the credits. You won.', 0x35d455, 'icon_coin')) out.push({ type: 'elevator', choice: 'cashOut' });
    if (c(660, '2', 'KEEP CLIMBING', `ENDLESS MODE. Every floor is much tougher than the last and has its own HOUSE RULE. How far can one build go?`, 0xff5a5a, 'icon_flame')) out.push({ type: 'elevator', choice: 'climb' });
  } else {
    u.loud(640, 110, 'WHERE TO?', 60, '#ffd23e'); u.text(640, 160, `floor ${w.floorIndex + 2}. Pick your poison.`, 18, '#ffffff', 0.5, 0.5);
    const pics: Record<string, string> = { gift: 'char_plush_0', spa: 'char_bather_0', drag: 'char_dancer_0', highlimit: 'char_loanshark_0', clinic: 'char_capsule_0', magic: 'char_rabbit_0' };
    const cols: Record<string, number> = { gift: 0xff8ad8, spa: 0x9ae8ff, drag: 0xff5ad1, highlimit: 0xffd23e, clinic: 0x9aff6a, magic: 0xc08cff };
    f.next.forEach((id, i) => {
      const t = THEMES[id], x = 180 + i * 480, hot = u.over(x, 200, 440, 350), col = cols[id] ?? 0xffd23e;
      u.rect(x, 200, 440, 350, hot ? 0x2a1a40 : 0x140c20, 0.97); u.frame(x, 200, 440, 350, col, hot ? 6 : 3);
      u.glow(x + 220, 300, 90, col, 0.4); u.image(x + 220, 300 + Math.sin(time / 300 + i) * 5, pics[id] ?? 'prop_slotDecor', 5);
      u.loud(x + 220, 396, `[${i + 1}] ${t.name}`, 32, css(col)); u.wrap(x + 220, 422, 390, t.blurb, 15, '#ffffff', 0.5); if (t.tip) u.wrap(x + 220, 464, 390, t.tip, 13, '#c8b8e0', 0.5);
      if (hot && u.click) out.push({ type: 'elevator', choice: 'climb', theme: id });
    });
  }
  u.text(640, 600, '[E] not yet', 14, '#c8b8e0', 0.5, 0.5);
}

// ------------------------------------------------------------------ PAUSE: everything you own, and the controls

export function drawPause(u: Ui, w: World, p: Player): { quit: boolean } {
  u.rect(0, 0, W, H, 0x05030a, 0.88);
  u.loud(640, 34, 'PAUSED', 42, '#ffd23e'); u.text(640, 64, 'Esc, P or Tab to carry on', 13, '#c8b8e0', 0.5, 0.5);
  const gun = (x: number, g: Gear, title: string, st: ReturnType<typeof effectiveStats>) => {
    const ink = rarityInk(g.rarity), b = WEAPON_BASES[g.baseId];
    u.panel(x, 84, 300, 470, ink); u.text(x + 12, 92, title, 12, '#c8b8e0'); u.image(x + 246, 122, gunKey(g), 4, gunTint(g));
    u.text(x + 12, 110, gearName(g), gearName(g).length > 20 ? 13 : 16, css(ink)); u.text(x + 12, 132, `POWER ${Math.round(gunPower(g))}`, 15, '#ffd23e');
    const hh = u.wrap(x + 12, 152, 276, b.blurb, 11.5, '#ffffff');
    u.text(x + 12, 158 + hh, `dmg ${st.damage.toFixed(1)}${st.pellets > 1 ? ' x' + st.pellets : ''}  rate ${st.fireRate.toFixed(1)}/s  mag ${st.magSize}\nreload ${st.reloadTime.toFixed(2)}s  crit +${Math.round(st.critBonus * 100)}%  durability ${Math.round(g.durability)}%`, 11, '#9ae8ff');
    partRows(u, x + 8, 194 + hh, 288, g.parts, 12);
    if (g.parts.length < CORE_PARTS + 2) u.text(x + 12, 534, `${CORE_PARTS + 2 - g.parts.length} EXTRA slot${g.parts.length === CORE_PARTS ? 's' : ''} still locked (FEATURE opens one)`, 10, '#8a7aa0');
  };
  gun(24, p.weapon, 'IN YOUR HANDS (with charms)', gunStats(p));
  if (p.stash) gun(334, p.stash, '[Q] SECOND GUN', effectiveStats(p.stash)); else { u.panel(334, 84, 300, 470, 0x4a4a5a); u.wrap(484, 280, 260, 'SECOND SLOT: EMPTY. The next gun you pick up goes here.', 14, '#8a7aa0', 0.5); }
  // charms
  u.panel(644, 84, 322, 470, 0x9aff6a); u.text(656, 92, `LUCKY CHARMS: ${charmCount(p)}`, 14, '#9aff6a');
  const ids = Object.keys(p.charms);
  let tip = ids[0];
  ids.forEach((id, i) => {
    const x = 672 + (i % 7) * 44, y = 134 + Math.floor(i / 7) * 46, d = CHARMS[id];
    if (u.over(x - 21, y - 21, 42, 42)) { tip = id; u.rect(x - 21, y - 21, 42, 42, 0x3a5a2a); }
    u.image(x, y, `icon_${d.icon}`, 2); if (p.charms[id] > 1) u.text(x + 17, y + 17, `x${p.charms[id]}`, 12, '#ffffff', 1, 1);
  });
  if (tip) { const d = CHARMS[tip]; u.rect(652, 436, 306, 110, 0x0a0610); u.text(664, 444, d.name, 15, css(charmColor(d))); u.wrap(664, 464, 286, `${d.desc}${p.charms[tip] > 1 ? ` (x${p.charms[tip]})` : ''}`, 13, '#ffffff'); u.wrap(664, 504, 286, `"${d.joke}"`, 11, '#a898c0'); }
  else u.wrap(805, 280, 270, 'None yet. LUCKY 7s hand them out, and so do prize crates.', 14, '#8a7aa0', 0.5);
  // controls
  const cx = 976; u.panel(cx, 84, 280, 470, 0x5af0ff); u.text(cx + 12, 92, 'CONTROLS', 14, '#5af0ff');
  const rows: [string, string][] = [['W A S D', 'move'], ['Mouse', 'aim, left click to shoot'], ['Shift', `dash: untouchable for ${DASH.invuln}s`],
    ...(p.classId === 'slick' ? [['Space', 'FOCUS: ring soaks up shots'], ['F / G', 'hold: burst / heal']] as [string, string][] : [['Space', 'parry, just before a hit']] as [string, string][]),
    ['R', 'reload'], ['Q', 'switch gun'], ['Right clk', 'throw a chip (hold: harder)'], ['Wheel / C', 'which chip'], ['E', 'use, play, pick up'], ['Tab', 'this screen'], ['M', 'music / sound / off']];
  rows.forEach(([k, v], i) => { u.text(cx + 12, 118 + i * 22, k, 12, '#5af0ff'); u.text(cx + 92, 118 + i * 22, v, 11, '#ffffff'); });
  const c = CLASSES[p.classId];
  u.text(cx + 12, 396, `${c.name}, ${c.className}`, 14, '#ffd23e'); u.wrap(cx + 12, 416, 260, c.how.join(' '), 11.5, '#ffffff');
  const s = w.stats, rule = ruleById(w.floor.rule);
  u.text(640, 576, `${w.floor.def.title}    ${Math.floor(w.time / 60)}:${String(Math.floor(w.time % 60)).padStart(2, '0')}    kills ${s.kills}    spins ${s.spins}    biggest win ${s.biggestWin}${w.floorIndex >= LAP ? `    ENDLESS` : ''}`, 14, '#ffffff', 0.5, 0.5);
  if (rule) u.text(640, 598, `HOUSE RULE: ${rule.name}. ${rule.desc}`, 14, '#ff8a8a', 0.5, 0.5);
  return { quit: u.button(1016, 616, 220, 40, 'GIVE UP THIS RUN', true, 0x8a3a4a, 14) };
}
