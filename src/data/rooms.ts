// Challenge rooms: walk in, the door locks, beat the game, take the prize. Rules in src/sim/rooms.ts.
export const SIDE_GAMES = {
  // Every guest wears a card. Beating one adds it to your hand.
  club21: { title: 'THE 21 CLUB', how: 'Every guest wears a CARD. Beat cards that add up to EXACTLY 21. Go over and the pit crew comes in. Three hands. Three busts and you are out.', hands: 3, guests: [4, 5, 6], crew: 2, maxBusts: 3, bonus: 1.2, won: 'WINNER WINNER!', lost: 'THREE BUSTS. OUT YOU GO.' },
  // The ball lands faster and faster, and the squares get smaller.
  roulette: { title: 'LIVE ROULETTE', how: 'Be on the colour that is called when the ball lands. It gets faster, the squares get smaller, and they keep coming.', bonus: 1.2, balls: 10, period: 3.3, faster: 0.17, small: 4, damage: 22, waves: { 10: 3, 7: 4, 4: 4 } as Record<number, number>, won: 'YOU BROKE THE TABLE', lost: '' },
  // Elites, more elites, and then the bouncer.
  vip: { title: 'VIP ROOM', how: 'Three rounds of elites. The last one brings the BOUNCER. Gift bag, free spins, and no refunds.', rounds: [3, 5, 2], bonus: 1, freeSpins: 5, won: 'YOU ARE THE VIP NOW', lost: '' },
  // Stand in the light. The light moves. So do they.
  hotseat: { title: 'THE HOT SEAT', how: 'Stand in the MOVING SPOTLIGHT until the bar is full. Step out and it drains. Nobody stops coming until you are done.', bonus: 1.2, seconds: 26, drain: 0.35, radius: 104, every: 2.1, most: 7, moveEvery: 5, speed: 105, won: 'STANDING OVATION', lost: '' },
  champEvery: 2.6, champDamage: 15, champReach: 330, champSpeed: 300, // the bouncer: a stomp, then a fistful of 7s
  tubHeal: 9, // health a second in a hot tub
  ventDamage: 11,
};
export type SideKind = 'club21' | 'roulette' | 'vip' | 'hotseat';
