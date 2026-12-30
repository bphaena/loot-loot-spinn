// Side rooms: walk in, the door locks, beat the game, take the prize. Rules in src/sim/rooms.ts.
export const SIDE_GAMES = {
  club21: { title: 'THE 21 CLUB', how: 'Beat everyone using 21 SHOTS or fewer. Exactly 21 pays double.', guests: 3, bonus: 0.8, won: 'WINNER WINNER!', lost: 'BUST! Over 21.' },
  roulette: { title: 'LIVE ROULETTE', how: 'Stand on the colour that is called when the ball lands.', guests: 3, bonus: 1, period: 3.4, balls: 5, damage: 16, won: 'YOU BROKE THE TABLE', lost: '' },
  vip: { title: 'VIP ROOM', how: 'Beat the elites. Win a gift bag and free spins.', guests: 3, bonus: 1, freeSpins: 1, won: 'YOU ARE THE VIP NOW', lost: '' },
  tubHeal: 9, // health a second in a hot tub
  ventDamage: 11,
};
export type SideKind = 'club21' | 'roulette' | 'vip';
