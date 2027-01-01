// THE STORY, and every word anybody says.
// You hit the biggest jackpot in the history of the building. The owner, BIG CASINO, called it a
// "machine malfunction", kept the money, and had you thrown out with the trash. The trash had a gun in it.

export interface Line { who: string; text: string } // who = a picture key (char_<who>) and a name in SPEAKERS

export const SPEAKERS: Record<string, { name: string; color: string }> = {
  bigcasino: { name: 'BIG CASINO', color: '#ffd23e' },
  security: { name: 'SECURITY', color: '#ff8a8a' },
  kenny: { name: 'KENNY', color: '#ff8a5a' },
  slick: { name: 'SLICK', color: '#8ab4ff' },
  jimmy: { name: 'JIMMY', color: '#9aff6a' },
  groom: { name: 'THE GROOM', color: '#ffffff' },
  clawdia: { name: 'CLAWDIA', color: '#ff8ad8' },
  deeptissue: { name: 'DEEP TISSUE', color: '#9ae8ff' },
  anita: { name: 'ANITA JACKPOT', color: '#ff5ad1' },
  speeddealer: { name: 'THE SPEED DEALER', color: '#ff5a5a' },
  bigpharma: { name: 'BIG PHARMA', color: '#9aff6a' },
  vanisho: { name: 'THE GREAT VANISHO', color: '#c08cff' },
  pitboss: { name: 'THE PIT BOSS', color: '#c8c8d8' },
  bandit: { name: 'THE ONE-ARMED BANDIT', color: '#ff6a2e' },
  operator: { name: 'RIDE OPERATOR', color: '#5af0ff' },
};

/** The opening, played over the alley. Skippable, and only shown in full the first time. */
export const INTRO: Record<string, Line[]> = {
  kenny: [
    { who: 'kenny', text: 'SEVEN. SEVEN. SEVEN!! I WON! TEN MILLION CHIPS!' },
    { who: 'bigcasino', text: 'Congratulations, champ. Funny thing, though. That there is a "machine malfunction".' },
    { who: 'bigcasino', text: 'Malfunction voids all pays. Boys? Take out the trash.' },
  ],
  slick: [
    { who: 'slick', text: 'Forty-one hands. Forty-one wins. It is only arithmetic, gentlemen.' },
    { who: 'bigcasino', text: 'Counting is not cheating, kid. You are right. Winning is, though. In my building.' },
    { who: 'bigcasino', text: 'Keep the chips he came with. Keep the ones he won. Take out the trash.' },
  ],
  jimmy: [
    { who: 'jimmy', text: 'One more spin and I win it ALL back. The house. The dog. The other house.' },
    { who: 'bigcasino', text: 'And look at that! You did win it back. All of it. ...Pretend you did not see that, boys.' },
    { who: 'bigcasino', text: 'You were never here, pal. Take out the trash.' },
  ],
};
export const GUN_FOUND = 'There is a gun in this trash.';

/** What he says over the speakers as you arrive. {n} = floor number. */
export const ARRIVE: Record<string, string[]> = {
  casino: ['Attention, guests: a piece of trash has blown back in off the street. Somebody get that.', 'Security, why am I looking at the trash on camera one?', 'You came back. Through the FRONT door. That is adorable.'],
  gift: ['Welcome to the gift shop. You cannot afford anything here. I made sure.', 'You break it, you bought it. That goes for my employees too.'],
  spa: ['You look tense. My guy downstairs will fold you like a towel.', 'Robes are complimentary. Funerals are not.'],
  drag: ['The one good thing in this building, and you had to walk in during the second number.', 'Anita sells more tickets than the slots. So she is allowed to kill you.'],
  rest: ['Fine. Eat. Nobody dies in the buffet. Not from violence, anyway.', 'Enjoy the shrimp. I would not enjoy the shrimp.'],
  highlimit: ['High limit. Shark tank is a figure of speech. Mostly.', 'You are spending MY money in MY machines. I love this. Keep going.'],
  clinic: ['You have been bleeding on my carpet. Get seen by a professional.', 'I own the pills, I own the pharmacy, I own the guy who makes you need them.'],
  magic: ['For my next trick: your savings.', 'You are nearly good at this. It is starting to annoy me.'],
  vault: ['That is my counting room. Nobody has ever seen it and left. Say hi to the last guy.', 'My pit boss never lost a fight. He never drops a chip, either. Company policy.'],
  penthouse: ['...Alright. Alright! Come up. Bring the gun. Let us settle your account.', 'Again?! Fine. I will have the carpet cleaned. AGAIN.'],
  club: ['Do not touch my chair. ...Do not SIT in my chair.'],
};

/** Boss intros: one line each, plus the hint that matters. */
export const BOSS_LINES: Record<string, { say: string; hint: string }> = {
  groom: { say: 'It is my LAST NIGHT OF FREEDOM and you are STANDING IN IT!', hint: 'His BACHELORS take hits for him. Thin out the party first.' },
  clawdia: { say: 'INSERT COIN. INSERT COIN. INSERT... YOU.', hint: 'She is armoured. THROW A CHIP at her (right click) to pop her open!' },
  deeptissue: { say: 'You carry a lot of tension. In your neck. I will remove it. The neck.', hint: 'Steam protects him. Bait his CHARGE through a COLD POOL.' },
  anita: { say: 'Oh honey. You wore THAT? To MY show?', hint: 'She dazzles outside the SPOTLIGHT. Stand in it and she will come to take it back.' },
  speeddealer: { say: 'hithithithit STAND hithit you in? you in?? YOU ARE IN', hint: 'He takes your chips every second. He CRASHES after a big shuffle: hit him then.' },
  bigpharma: { say: 'Have you tried being healthier? No? Good. Business is good.', hint: 'His DRIP BAGS heal and shield him. Smash them. Pillars block lasers.' },
  vanisho: { say: 'Behold! Three of me! Only one of me is any GOOD!', hint: 'After the shuffle, only the REAL one has a shadow. Hit him to stun him.' },
  pitboss: { say: 'House policy.', hint: 'Purple = cannot be parried. Bait his CHARGE into a wall. Do not hit him while he glows gold.' },
  bigcasino: { say: 'You want your ten million? Come and get it, malfunction.', hint: 'Bodyguards first. Then he plays by casino rules, so can you.' },
  bandit: { say: 'YOU SHOULD NOT HAVE PULLED THAT.', hint: 'He is armoured until he PULLS HIS OWN ARM. Unload on him then to JAM him!' },
};

export const TAUNTS_ON_DEATH = [
  'Take out the trash.', 'The house always wins. It is on the sign.', 'Better luck next time! That is a joke. There is no luck.',
  'Somebody mop that.', 'Send flowers to his family. Bill his family.', 'I had money on you. Against you. A lot of it.',
];

export const ENDING: Line[] = [
  { who: 'bigcasino', text: 'Wait... wait. The machine... it says three sevens. This cannot... it must be a...' },
  { who: 'player', text: 'Malfunction?' },
  { who: 'bigcasino', text: '...' },
  { who: 'player', text: 'Boys. Take out the trash.' },
];

/** One-time hints. Each is shown once, ever, the first time it matters, so repeat runs are clean. */
export const HINTS: Record<string, string> = {
  move: 'WASD to move. Aim with the mouse, LEFT CLICK to shoot. SHIFT dashes, and nothing can hurt you mid-dash.',
  slot: 'That gold glow is a SLOT MACHINE, and the first spin is on the house. Walk up and press E. Machines are how you get stronger.',
  parry: 'See the red "!" over his head? Press SPACE just before he hits you to PARRY: it stuns him, or sends his shot back.',
  purple: 'PURPLE attacks cannot be parried. SHIFT to dash through them.',
  chips: 'You are carrying plenty of chips. Do not hoard them: find a machine (gold dots on the map) and get stronger.',
  gunsmith: 'THE GUNSMITH rolls new parts for the gun in your hands. Lock what you like, and leave a bad result.',
  charm: 'CHARMS are permanent and they stack. Press TAB any time to see everything you have.',
  bath: 'BATHROOMS are safe: nobody can hurt you in there. Go out the back and you come out the other side of the building.',
  boss: 'That is the BOSS ROOM. Once you go in the doors lock. Spend your chips BEFORE you go in.',
  side: 'A side room. Go in and the door locks until you beat its game. Optional, but the prizes are good.',
  gun2: 'You can carry two guns. Q switches. Each one is upgraded separately.',
  chipthrow: 'RIGHT CLICK throws a chip. It hurts, and some things in this building only respond to money.',
  prize: 'A PRIZE CRATE. Press E to open it and pick one of three.',
  elite: 'The glowing ones are ELITES: tougher, but stuffed with chips.',
  low: 'Low on health? LUCKY 7s can land cherries, bathrooms are safe, and hearts drop from guests.',
};

/** Short things guests yell when a fight starts. */
export const BARKS: Record<string, string[]> = {
  old: ['THAT\'S MY MACHINE!', 'I was here FIRST!', 'I\'m on a fixed income!'],
  drunk: ['You lookin\' at me?', 'I love you, man. FIGHT ME.', 'Where\'s my shoe'],
  dealer: ['Place your bets.', 'No more bets.', 'Pick a card.'],
  waitress: ['No tip?!', 'On the house!', 'Two drink minimum!'],
  highroller: ['Do you know who I am?', 'I own a boat.'],
  tourist: ['SAY CHEESE!', 'Is this the real one?', 'Harold, get the camera!'],
  towelboy: ['Towel, sir?', 'Please rate your visit!'],
  bather: ['CANNONBALL!', 'Water\'s great!', 'I\'m on vacation!'],
  dancer: ['5, 6, 7, 8!', 'And TURN!', 'Work it!'],
  bachelorette: ['WOOOOO!', 'SHE\'S GETTING MARRIED!', 'SHOTS!'],
  rabbit: ['...', '(thump)'],
  assistant: ['Not again...', 'Watch my better half!'],
  elvish: ['Thank ya. Thank ya verra much.', 'Uh-huh-huh.', '$20 for a photo, baby.'],
  statue: ['(does not move)'],
  rep: ['Ask your doctor!', 'Have a free pen!'],
  capsule: ['TAKE WITH FOOD!', 'DO NOT OPERATE ME!'],
  riot: ['Sir. SIR.', 'Hands where I can bill them.'],
  drone: ['BZZT. SMILE.', 'RECORDING.'],
  loanshark: ['You\'re LATE.', 'Interest is due.'],
  security: ['HEY!', 'You again?!'],
};
