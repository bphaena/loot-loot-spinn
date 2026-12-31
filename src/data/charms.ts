// LUCKY CHARMS: passive items you win from machines, bosses and challenge rooms. They stack forever.
// tier 1 = common, 2 = good, 3 = great. curse = from Hell's Bells (strong, with a catch). ride = only from the rollercoaster.
// What each one does is applied in src/sim/charms.ts and where the thing happens (hits, kills, dashes...).

export interface CharmDef {
  id: string;
  name: string;
  icon: string;
  tier: 1 | 2 | 3;
  pool: 'normal' | 'curse' | 'ride';
  desc: string;
  joke: string;
  max?: number;
}

const c = (id: string, name: string, icon: string, tier: 1 | 2 | 3, desc: string, joke: string, o: Partial<CharmDef> = {}): CharmDef => ({ id, name, icon, tier, desc, joke, pool: 'normal', ...o });

const list: CharmDef[] = [
  // ---- tier 1
  c('penny', 'Lucky Penny', 'coin', 1, '+10% damage', 'Found heads up. In a toilet.'),
  c('espresso', 'Espresso Shot', 'cup', 1, '+9% fire rate', 'It is 4am. It is always 4am.'),
  c('energy', 'Gas Station Energy Drink', 'can', 1, '+7% move speed', 'Contains one (1) ingredient.'),
  c('buffetplate', 'Buffet Plate', 'plate', 1, '+18 max health', 'You went back for thirds.'),
  c('foot', 'Rabbit\'s Foot', 'foot', 1, '+7% crit chance', 'Not lucky for the rabbit.'),
  c('clip', 'Money Clip', 'clip', 1, '+14% chips from kills', 'Rich people have too many cards to fold.'),
  c('cargo', 'Cargo Shorts', 'pockets', 1, '+18% magazine', 'Eleven pockets. Zero dates.'),
  c('gloves', 'Dealer\'s Gloves', 'hands', 1, '-12% reload time', 'No fingerprints either.'),
  c('fries', 'Cheese Fries', 'fries', 1, 'Kills heal +1 HP', 'Technically a vegetable.'),
  c('mug', 'Souvenir Mug', 'mug', 1, 'Take 6% less damage', 'I LOST IT ALL AND ALL I GOT WAS THIS MUG'),
  c('coupon', 'Coupon Book', 'ticket', 1, 'Machines cost 7% less', 'Expired in 1998. Works anyway.'),
  c('sauce', 'Pocket Hot Sauce', 'sauce', 1, 'Hits have a 9% chance to set people on fire', 'Swag.'),
  // ---- tier 2
  c('cigar', 'Exploding Cigar', 'bomb', 2, 'Hits have a 9% chance to EXPLODE', 'Classic.'),
  c('socks', 'Static Socks', 'bolt', 2, 'Hits have a 14% chance to zap 3 enemies', 'Casino carpet does this to a person.'),
  c('ball', 'Roulette Ball', 'ball', 2, 'A ball circles you and smacks people', 'Always bet on orbit.'),
  c('flamingo', 'Attack Flamingo', 'flamingo', 2, 'A pink friend who shoots at people', 'Stolen from a hotel lawn. Loyal.'),
  c('umbrella', 'Cocktail Umbrella', 'umbrella', 2, 'Dashing through people cuts them', 'Tiny. Festive. Sharp.'),
  c('shoes', 'Getaway Shoes', 'shoe', 2, 'Dash recharges 22% faster', 'Fell off a truck. You were in the truck.'),
  c('pokerface', 'Poker Face', 'mask', 2, 'After a parry: +35% damage for 5s', 'What parry? I didn\'t parry.'),
  c('ace', 'Ace Up Your Sleeve', 'ace', 2, 'First shot after a reload hits for +120%', 'There are now six aces in this deck.'),
  c('sunk', 'Sunk Cost', 'anchor', 2, 'Every LOSING spin: +0.5% damage, up to +75%', 'I\'m due. I\'m so due.'),
  c('ring', 'High Roller Ring', 'ring', 2, 'Up to +30% damage the more chips you hold', 'Turns your finger green. Money green.'),
  c('loaded', 'Loaded Dice', 'dice', 2, '+35% crit damage', 'They only ever roll sevens.'),
  c('bobble', 'Bobblehead', 'bobble', 2, 'Thrown chips do double damage and explode', 'He nods. He understands.'),
  c('tips', 'Tip Jar', 'tips', 2, 'Hits have a 6% chance to knock out chips', 'It just makes everyone nicer.'),
  c('loose', 'Loose Lever', 'lever', 2, '6% of spins are FREE', 'Don\'t tell maintenance.'),
  c('ice', 'Ice Bucket', 'ice', 2, 'Hits have a 12% chance to chill people', 'For charity.'),
  c('clover', 'Four-Leaf Clover', 'clover', 2, 'Machines roll better loot', 'A regular clover with a leaf taped on.'),
  // ---- tier 3
  c('insurance', 'Life Insurance', 'paper', 3, 'Cheat death once (uses it up)', 'Read the fine print. Actually, don\'t.'),
  c('twins', 'The Lucky Twins', 'twins', 3, '20% chance to fire a free extra shot', 'They finish each other\'s sentences. And enemies.'),
  c('discoball', 'Disco Ball', 'disco', 3, 'Parries fire shards at everyone nearby', 'You can dance if you want to.'),
  c('martini', 'Bottomless Martini', 'martini', 3, 'Heal 1.2% of the damage you deal', 'Shaken. You, not the drink.'),
  c('neon', 'Stolen Neon Sign', 'neon', 3, '+30% bullet size, +20% damage', 'It says GIRLS GIRLS GIR.'),
  c('goldtooth', 'Gold Tooth', 'tooth', 3, 'Killing blows splash 40% damage nearby', 'Not yours.'),
  c('vipcard', 'Black Card', 'card', 3, 'Machines cost 20% less, +15% damage', 'Declined everywhere but here.'),
  c('monkey', 'Lucky Monkey Paw', 'paw', 3, '+25% damage, +10% fire rate, +10 max HP', 'One finger curls. Probably fine.'),
  // ---- curses (Hell's Bells)
  c('contract', 'Devil\'s Marker', 'horns', 3, '+70% damage. -25 max health', 'Signed in ketchup, they said.', { pool: 'curse' }),
  c('glassdice', 'Glass Dice', 'dice', 3, 'Crits do +120% damage. You take 25% more', 'Do not roll on tile.', { pool: 'curse' }),
  c('habit', 'Bad Habit', 'flame', 3, 'DOUBLE chips from kills. Kills no longer heal', 'I can quit any time.', { pool: 'curse' }),
  c('overtime', 'Overtime', 'clock', 3, '+45% fire rate. -12% move speed', 'Hell has no labour laws.', { pool: 'curse' }),
  c('soulchip', 'Soul Chip', 'skull', 3, '+5% damage per floor climbed. Heal 40% less', 'Worth one (1) soul. No refunds.', { pool: 'curse' }),
  // ---- rollercoaster exclusives
  c('photo', 'On-Ride Photo', 'camera', 3, '+25% damage while moving', 'Your face. My god. Your FACE.', { pool: 'ride' }),
  c('finger', 'Foam Finger', 'finger', 3, '+30% knockback, +20% damage, +10% crit', 'WE\'RE NUMBER ONE', { pool: 'ride' }),
  c('churro', 'Forbidden Churro', 'churro', 3, 'Slowly heal all the time (1 HP a second)', '$19.99', { pool: 'ride' }),
  c('pass', 'Season Pass', 'ticket', 3, '12% of spins are FREE, +10% damage', 'Blackout dates apply.', { pool: 'ride' }),
  c('seatbelt', 'Loose Lap Bar', 'lever', 3, 'Dash twice as often. +8% move speed', 'Keep arms and legs inside. Or don\'t.', { pool: 'ride' }),
];

export const CHARMS: Record<string, CharmDef> = Object.fromEntries(list.map((x) => [x.id, x]));
export const CHARM_LIST = list;
export const CHARM_TIER_COLOR = { 1: 0x9ad8ff, 2: 0x9aff6a, 3: 0xffd23e } as const;
export const CHARM_TIER_NAME = { 1: 'COMMON', 2: 'GOOD STUFF', 3: 'THE GOOD GOOD' } as const;
export const charmColor = (d: CharmDef): number => (d.pool === 'curse' ? 0xff3b3b : d.pool === 'ride' ? 0xff5ad1 : CHARM_TIER_COLOR[d.tier]);
export const charmLabel = (d: CharmDef): string => (d.pool === 'curse' ? 'CURSED' : d.pool === 'ride' ? 'RIDE EXCLUSIVE' : CHARM_TIER_NAME[d.tier]);
