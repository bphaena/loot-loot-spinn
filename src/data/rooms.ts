// Challenge rooms: walk in, the door locks, beat the game, take the prize. Rules in src/sim/rooms.ts.
export const SIDE_GAMES = {
  // Every guest wears a card. Beating one adds it to your hand. From the second hand the cards swap owners and the dealer deals at you.
  club21: { title: 'THE 21 CLUB', how: 'Every guest wears a CARD. Beat cards that add up to EXACTLY 21. Go over and the pit crew comes in. Three hands, and after the first the cards SWAP OWNERS.', hands: 3, guests: [5, 7, 8], crew: 3, maxBusts: 3, swapEvery: 7, swapWarn: 1.5, dealEvery: 4.6, dealSpeed: 190, dealDamage: 13, dealGap: 190, bonus: 1.5, won: 'WINNER WINNER!', lost: 'THREE BUSTS. OUT YOU GO.' },
  // The ball lands faster and faster, and the squares get smaller.
  roulette: { title: 'LIVE ROULETTE', how: 'Be on the colour that is called when the ball lands. It gets faster, the squares get smaller, and they keep coming.', bonus: 1.5, balls: 14, period: 3.2, faster: 0.13, small: 6, damage: 22, waves: { 14: 4, 11: 5, 8: 5, 5: 5, 2: 4 } as Record<number, number>, won: 'YOU BROKE THE TABLE', lost: '' },
  // Elites, more elites, and then the bouncer. Higher up he brings his brother.
  vip: { title: 'VIP ROOM', how: 'Four rounds of elites. The last one brings the BOUNCER. Gift bag, free spins, and no refunds.', rounds: [3, 5, 7, 3], twinsFrom: 5, bonus: 1.4, freeSpins: 5, won: 'YOU ARE THE VIP NOW', lost: '' },
  // Stand in the light. The light moves, and shrinks. They keep coming, and the crowd throws drinks.
  hotseat: { title: 'THE HOT SEAT', how: 'Stand in the MOVING SPOTLIGHT until the bar is full. It SHRINKS as you go, and the crowd THROWS DRINKS. Step out and the bar drains. You have 90 seconds.', bonus: 1.5, seconds: 30, drain: 0.25, limit: 90, radius: 124, radiusEnd: 84, every: 2.3, most: 7, moveEvery: 5, speed: 120, drinkEvery: [2.2, 1.3], drinkRadius: 50, drinkDelay: 0.95, drinkDamage: 11, won: 'STANDING OVATION', lost: 'BOOED OFF THE STAGE' },
  // Guests in these rooms are tougher than the ones outside, and there are more of them the higher you climb.
  tough: 1, toughPerFloor: 0.12, moreEvery: 3, moreMax: 2,
  // However silly your gun is, a guest in here can only lose this share of their health in about a second.
  grit: { guest: 0.55, elite: 0.32, champ: 0.085 },
  champEvery: 2.6, champDamage: 15, champReach: 330, champSpeed: 300, // the bouncer: a stomp, then a fistful of 7s
  tubHeal: 9, // health a second in a hot tub
  ventDamage: 11,
};
export type SideKind = 'club21' | 'roulette' | 'vip' | 'hotseat';
/** How wide the spotlight is right now: it closes in as the bar fills. */
export const lightRadius = (fill: number): number => SIDE_GAMES.hotseat.radius + (SIDE_GAMES.hotseat.radiusEnd - SIDE_GAMES.hotseat.radius) * Math.min(1, fill);
