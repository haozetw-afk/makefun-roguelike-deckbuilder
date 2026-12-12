// cards.js — the card library, relics, and card-instance helpers for Emberfall.
// Every card is data: main.js interprets the effect fields, render.js draws the face.
// Effect fields: dmg/hits (per hit), block, draw, energy, str (Strength), vuln, weak,
// poison, heal, aoe (hits every enemy), exhaust (removed for the fight), self (lose HP).
// `up` holds the upgraded values merged over the base card at a rest site.

export const CARD_LIBRARY = {
  // --- starter deck ---
  strike:   { name: 'Lantern Strike', cost: 1, type: 'attack', rarity: 'starter', icon: '⚔', dmg: 6, text: 'Deal 6 damage.', up: { dmg: 9, text: 'Deal 9 damage.' } },
  guard:    { name: 'Ashen Guard', cost: 1, type: 'skill', rarity: 'starter', icon: '🛡', block: 5, text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
  kindle:   { name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', icon: '✦', energy: 1, exhaust: true, text: 'Gain 1 Energy. Exhaust.', up: { energy: 2, text: 'Gain 2 Energy. Exhaust.' } },
  // --- commons ---
  jab:      { name: 'Ember Jab', cost: 0, type: 'attack', rarity: 'common', icon: '✧', dmg: 4, text: 'Deal 4 damage.', up: { dmg: 6, text: 'Deal 6 damage.' } },
  twin:     { name: 'Twin Sparks', cost: 1, type: 'attack', rarity: 'common', icon: '⚡', dmg: 4, hits: 2, text: 'Deal 4 damage twice.', up: { dmg: 5, text: 'Deal 5 damage twice.' } },
  sweep:    { name: 'Cinder Sweep', cost: 1, type: 'attack', rarity: 'common', icon: '☄', dmg: 5, aoe: true, text: 'Deal 5 damage to ALL enemies.', up: { dmg: 7, text: 'Deal 7 damage to ALL enemies.' } },
  brace:    { name: 'Iron Brace', cost: 1, type: 'skill', rarity: 'common', icon: '⛨', block: 8, text: 'Gain 8 Block.', up: { block: 11, text: 'Gain 11 Block.' } },
  oil:      { name: 'Lamp Oil', cost: 1, type: 'skill', rarity: 'common', icon: '🪔', draw: 2, text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },
  trip:     { name: 'Tripwire', cost: 1, type: 'skill', rarity: 'common', icon: '🪢', weak: 2, text: 'Apply 2 Weak. (Attacks deal 25% less.)', up: { weak: 3, text: 'Apply 3 Weak. (Attacks deal 25% less.)' } },
  expose:   { name: 'Expose Flaw', cost: 1, type: 'skill', rarity: 'common', icon: '◎', vuln: 2, text: 'Apply 2 Vulnerable. (Takes 50% more damage.)', up: { vuln: 3, text: 'Apply 3 Vulnerable. (Takes 50% more damage.)' } },
  venom:    { name: 'Soot Venom', cost: 1, type: 'attack', rarity: 'common', icon: '☠', dmg: 3, poison: 4, text: 'Deal 3 damage. Apply 4 Poison.', up: { dmg: 4, poison: 6, text: 'Deal 4 damage. Apply 6 Poison.' } },
  rally:    { name: 'Rallying Glow', cost: 1, type: 'skill', rarity: 'common', icon: '☀', block: 4, draw: 1, text: 'Gain 4 Block. Draw 1 card.', up: { block: 6, draw: 2, text: 'Gain 6 Block. Draw 2 cards.' } },
  // --- uncommons ---
  heavy:    { name: 'Bell Toll', cost: 2, type: 'attack', rarity: 'uncommon', icon: '🔔', dmg: 14, text: 'Deal 14 damage.', up: { dmg: 19, text: 'Deal 19 damage.' } },
  flurry:   { name: 'Spark Flurry', cost: 1, type: 'attack', rarity: 'uncommon', icon: '✺', dmg: 3, hits: 3, text: 'Deal 3 damage 3 times.', up: { dmg: 4, text: 'Deal 4 damage 3 times.' } },
  wall:     { name: 'Reliquary Wall', cost: 2, type: 'skill', rarity: 'uncommon', icon: '🏰', block: 14, text: 'Gain 14 Block.', up: { block: 18, text: 'Gain 18 Block.' } },
  stoke:    { name: 'Stoke the Flame', cost: 1, type: 'power', rarity: 'uncommon', icon: '🔥', str: 2, text: 'Gain 2 Strength. Attacks deal +2 damage.', up: { str: 3, text: 'Gain 3 Strength. Attacks deal +3 damage.' } },
  antidote: { name: 'Mending Draught', cost: 1, type: 'skill', rarity: 'uncommon', icon: '⚗', heal: 6, exhaust: true, text: 'Heal 6 HP. Exhaust.', up: { heal: 10, text: 'Heal 10 HP. Exhaust.' } },
  riposte:  { name: 'Glass Riposte', cost: 1, type: 'attack', rarity: 'uncommon', icon: '🗡', dmg: 7, block: 5, text: 'Deal 7 damage. Gain 5 Block.', up: { dmg: 10, block: 7, text: 'Deal 10 damage. Gain 7 Block.' } },
  concentrate: { name: 'Deep Breath', cost: 0, type: 'skill', rarity: 'uncommon', icon: '🌬', draw: 2, exhaust: true, text: 'Draw 2 cards. Exhaust.', up: { draw: 3, text: 'Draw 3 cards. Exhaust.' } },
  bloodpact:{ name: 'Blood Wick', cost: 0, type: 'skill', rarity: 'uncommon', icon: '🩸', energy: 2, self: 3, exhaust: true, text: 'Lose 3 HP. Gain 2 Energy. Exhaust.', up: { energy: 3, text: 'Lose 3 HP. Gain 3 Energy. Exhaust.' } },
  // --- rares ---
  nova:     { name: 'Lantern Nova', cost: 2, type: 'attack', rarity: 'rare', icon: '💥', dmg: 11, aoe: true, text: 'Deal 11 damage to ALL enemies.', up: { dmg: 15, text: 'Deal 15 damage to ALL enemies.' } },
  execution:{ name: 'Final Toll', cost: 2, type: 'attack', rarity: 'rare', icon: '⚰', dmg: 22, text: 'Deal 22 damage.', up: { dmg: 30, text: 'Deal 30 damage.' } },
  aegis:    { name: 'Aegis of Dawn', cost: 2, type: 'power', rarity: 'rare', icon: '🌅', block: 10, str: 1, draw: 1, text: 'Gain 10 Block, 1 Strength. Draw 1 card.', up: { block: 14, str: 2, text: 'Gain 14 Block, 2 Strength. Draw 1 card.' } },
  plague:   { name: 'Ash Plague', cost: 1, type: 'skill', rarity: 'rare', icon: '🦠', poison: 6, aoe: true, text: 'Apply 6 Poison to ALL enemies.', up: { poison: 9, text: 'Apply 9 Poison to ALL enemies.' } },
  secondwind:{ name: 'Second Wind', cost: 1, type: 'skill', rarity: 'rare', icon: '♻', energy: 1, draw: 2, text: 'Gain 1 Energy. Draw 2 cards.', up: { energy: 2, text: 'Gain 2 Energy. Draw 2 cards.' } },
  // --- curses / status (added by enemies & events, never offered as rewards) ---
  soot:     { name: 'Soot', cost: 1, type: 'curse', rarity: 'curse', icon: '🌫', text: 'Unplayable. Clogs your hand.', unplayable: true },
};

export const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'kindle'];

export const RELICS = {
  emberheart: { name: 'Ember Heart', icon: '❤', text: 'Heal 6 HP after every fight.' },
  brasskey:   { name: 'Brass Key', icon: '🗝', text: 'Start each fight with 8 Block.' },
  warbell:    { name: 'War Bell', icon: '🔔', text: 'Start each fight with 1 Strength.' },
  coinpurse:  { name: 'Coin Purse', icon: '👛', text: 'Gain 40% more gold from fights.' },
  glasseye:   { name: 'Glass Eye', icon: '👁', text: 'Draw 1 extra card on your first turn.' },
  thornmail:  { name: 'Thorn Mail', icon: '🌵', text: 'Attackers take 3 damage back.' },
  soulcandle: { name: 'Soul Candle', icon: '🕯', text: 'Once per run, survive a killing blow at 1 HP.' },
  stormjar:   { name: 'Storm Jar', icon: '🫙', text: 'Gain +1 Energy on your first turn of each fight.' },
};

let uidCounter = 1;
/** A card instance in a deck/hand: library id + upgraded flag + unique id. */
export function makeCard(id, upgraded = false) {
  return { uid: uidCounter++, id, upgraded };
}

/** The effective definition of a card instance (upgrade merged in). */
export function cardDef(card) {
  const base = CARD_LIBRARY[card.id];
  return card.upgraded && base.up ? { ...base, ...base.up } : base;
}

/** Does this card need the player to pick an enemy target? */
export function needsTarget(card) {
  const d = cardDef(card);
  return !d.aoe && (d.dmg || d.vuln || d.weak || d.poison) && d.type !== 'skill' || (!d.aoe && (d.vuln || d.weak) && !d.block && !d.draw);
}

/** Reward pool weighted by rarity; elites and the boss skew rarer. */
export function rollRewardCards(rng, count = 3, elite = false) {
  const pool = Object.entries(CARD_LIBRARY)
    .filter(([, d]) => ['common', 'uncommon', 'rare'].includes(d.rarity))
    .map(([id, d]) => ({ id, w: d.rarity === 'common' ? 55 : d.rarity === 'uncommon' ? (elite ? 45 : 33) : (elite ? 22 : 9) }));
  const picked = [];
  while (picked.length < count && pool.length) {
    let total = pool.reduce((s, p) => s + p.w, 0);
    let roll = rng() * total;
    let idx = 0;
    while (roll > pool[idx].w) { roll -= pool[idx].w; idx++; }
    picked.push(pool.splice(idx, 1)[0].id);
  }
  return picked;
}

export function rollRelic(rng, owned) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
}
