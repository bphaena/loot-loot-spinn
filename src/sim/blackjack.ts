// Blackjack rules. Played against the house for chips at a blackjack table.
// One fresh 52-card deck per hand. Dealer stands on 17. A natural blackjack pays 3 to 2.

import { BLACKJACK } from '../data/balance';
import { rngOf } from './core';
import type { BlackjackHand, Player, World } from './types';

/** Points for one card: Ace = 11 (softened later), faces = 10. */
export function cardPoints(card: number): number {
  const rank = card % 13;
  return rank === 0 ? 11 : Math.min(10, rank + 1);
}

/** Best total for a hand, counting Aces as 1 where needed. */
export function handValue(cards: number[]): number {
  let total = 0, aces = 0;
  for (const c of cards) { total += cardPoints(c); if (c % 13 === 0) aces++; }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

export function currentBet(p: Player): number {
  return BLACKJACK.bets[p.bjBetIdx];
}

function finish(w: World, p: Player, h: BlackjackHand, result: BlackjackHand['result'], payout: number): void {
  h.phase = 'done';
  h.result = result;
  h.payout = Math.floor(payout);
  p.chips += h.payout;
  w.events.push({ type: 'sound', name: result === 'lose' || result === 'bust' ? 'deny' : result === 'push' ? 'menu' : result === 'blackjack' ? 'jackpot' : 'buy' });
}

function dealerPlays(w: World, p: Player, h: BlackjackHand): void {
  while (handValue(h.dealer) < BLACKJACK.dealerStandsOn) h.dealer.push(h.deck.pop()!);
  const pv = handValue(h.player), dv = handValue(h.dealer);
  if (dv > 21 || pv > dv) finish(w, p, h, 'win', h.bet * 2);
  else if (pv === dv) finish(w, p, h, 'push', h.bet);
  else finish(w, p, h, 'lose', 0);
}

export function blackjackMove(w: World, p: Player, move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown'): void {
  const h = p.bj;
  const inHand = !!h && h.phase === 'player';
  const deny = () => w.events.push({ type: 'sound', name: 'deny' });

  if (move === 'betUp' || move === 'betDown') {
    if (inHand) return;
    p.bjBetIdx = Math.max(0, Math.min(BLACKJACK.bets.length - 1, p.bjBetIdx + (move === 'betUp' ? 1 : -1)));
    return;
  }
  if (move === 'deal') {
    if (inHand) return;
    const bet = currentBet(p);
    if (p.chips < bet) return void deny();
    p.chips -= bet;
    w.stats.hands++;
    // shuffle a fresh deck
    const rng = rngOf(w);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) { const j = rng.int(0, i); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const hand: BlackjackHand = { phase: 'player', bet, deck, player: [deck.pop()!, deck.pop()!], dealer: [deck.pop()!, deck.pop()!], result: '', payout: 0 };
    p.bj = hand;
    w.events.push({ type: 'sound', name: 'menu' });
    if (handValue(hand.player) === 21) {
      if (handValue(hand.dealer) === 21) finish(w, p, hand, 'push', bet);
      else finish(w, p, hand, 'blackjack', bet * (1 + BLACKJACK.blackjackPays)); // bet back + 3:2
    }
    return;
  }
  if (!h || !inHand) return;
  if (move === 'hit') {
    h.player.push(h.deck.pop()!);
    w.events.push({ type: 'sound', name: 'chip' });
    const v = handValue(h.player);
    if (v > 21) finish(w, p, h, 'bust', 0);
    else if (v === 21) dealerPlays(w, p, h);
  } else if (move === 'stand') {
    dealerPlays(w, p, h);
  } else if (move === 'double') {
    // double the bet, take exactly one more card, then stand
    if (h.player.length !== 2 || p.chips < h.bet) return void deny();
    p.chips -= h.bet;
    h.bet *= 2;
    h.player.push(h.deck.pop()!);
    if (handValue(h.player) > 21) finish(w, p, h, 'bust', 0);
    else dealerPlays(w, p, h);
  }
}

/** Walking away mid-hand counts as standing, so a bet can never be left hanging. */
export function leaveTable(w: World, p: Player): void {
  if (p.bj && p.bj.phase === 'player') dealerPlays(w, p, p.bj);
}
