// enemies.js — the bestiary of the drowned reliquary and their intent patterns.
// An intent is what the enemy will do next turn, shown to the player before it lands:
// attack (dmg x hits), block, buff (gain Strength), debuff (Weak/Vulnerable/soot),
// or summon. Patterns cycle with a little randomness so no two fights read the same.

export const ENEMIES = {
  moth:    { name: 'Candle Moth', glyph: '🦋', hp: [24, 30], hue: 42, moves: [
    { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 4, hits: 2 }, { kind: 'buff', str: 2 } ] },
  acolyte: { name: 'Soot Acolyte', glyph: '🧙', hp: [30, 38], hue: 265, moves: [
    { kind: 'attack', dmg: 7 }, { kind: 'debuff', weak: 1 }, { kind: 'attack', dmg: 9 } ] },
  hound:   { name: 'Ash Hound', glyph: '🐺', hp: [26, 34], hue: 16, moves: [
    { kind: 'attack', dmg: 5, hits: 2 }, { kind: 'attack', dmg: 10 }, { kind: 'block', block: 8 } ] },
  knight:  { name: 'Drowned Knight', glyph: '♞', hp: [44, 54], hue: 205, moves: [
    { kind: 'attack', dmg: 11 }, { kind: 'block', block: 12 }, { kind: 'attack', dmg: 7, hits: 2 } ] },
  wraith:  { name: 'Bell Wraith', glyph: '👻', hp: [34, 42], hue: 175, moves: [
    { kind: 'debuff', vuln: 1 }, { kind: 'attack', dmg: 12 }, { kind: 'attack', dmg: 6, hits: 2 } ] },
  golem:   { name: 'Wax Golem', glyph: '🗿', hp: [58, 70], hue: 32, moves: [
    { kind: 'attack', dmg: 13 }, { kind: 'block', block: 14 }, { kind: 'buff', str: 3 } ] },
  spider:  { name: 'Vault Spider', glyph: '🕷', hp: [28, 36], hue: 320, moves: [
    { kind: 'attack', dmg: 4, hits: 3 }, { kind: 'debuff', soot: 1 }, { kind: 'attack', dmg: 8 } ] },
  // elites
  keeper:  { name: 'The False Keeper', glyph: '🎭', hp: [86, 96], hue: 280, elite: true, moves: [
    { kind: 'attack', dmg: 12 }, { kind: 'debuff', weak: 1, vuln: 1 }, { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'buff', str: 2 } ] },
  furnace: { name: 'Furnace Saint', glyph: '🔥', hp: [92, 104], hue: 8, elite: true, moves: [
    { kind: 'attack', dmg: 15 }, { kind: 'block', block: 16 }, { kind: 'attack', dmg: 8, hits: 2 }, { kind: 'buff', str: 2 } ] },
  // boss
  abbot:   { name: 'Abbot of the Last Bell', glyph: '☠', hp: [150, 150], hue: 350, boss: true, moves: [
    { kind: 'attack', dmg: 14 }, { kind: 'summon' }, { kind: 'attack', dmg: 8, hits: 2 },
    { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 20 }, { kind: 'block', block: 18 } ] },
};

const NORMAL_POOL = ['moth', 'acolyte', 'hound', 'knight', 'wraith', 'golem', 'spider'];
const ELITE_POOL = ['keeper', 'furnace'];

/** Build a fresh enemy instance with rolled HP and a starting intent. */
export function makeEnemy(id, rng, depth = 0) {
  const def = ENEMIES[id];
  const hp = def.hp[0] + Math.floor(rng() * (def.hp[1] - def.hp[0] + 1)) + depth * 2;
  const enemy = {
    id, name: def.name, glyph: def.glyph, hue: def.hue,
    elite: !!def.elite, boss: !!def.boss,
    hp, maxHp: hp, block: 0, str: 0, vuln: 0, weak: 0, poison: 0,
    moveIndex: Math.floor(rng() * def.moves.length), intent: null, enraged: false,
  };
  enemy.intent = rollIntent(enemy, rng);
  return enemy;
}

/** Advance the pattern (with occasional skips) and return the next intent. */
export function rollIntent(enemy, rng) {
  const moves = ENEMIES[enemy.id].moves;
  enemy.moveIndex = (enemy.moveIndex + 1) % moves.length;
  if (rng() < 0.18) enemy.moveIndex = (enemy.moveIndex + 1) % moves.length;
  const move = { ...moves[enemy.moveIndex] };
  // The Abbot enrages below half health: every attack hits harder.
  if (enemy.boss && enemy.hp <= enemy.maxHp / 2) { enemy.enraged = true; if (move.dmg) move.dmg += 4; }
  return move;
}

/** Human-readable intent, e.g. "⚔ 8×2" or "🛡 12" — readable at a glance. */
export function intentLabel(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  const bonus = enemy.str || 0;
  switch (m.kind) {
    case 'attack': return `⚔ ${(m.dmg + bonus) * (enemy.weak > 0 ? 0.75 : 1) | 0}${m.hits ? '×' + m.hits : ''}`;
    case 'block': return `🛡 ${m.block}`;
    case 'buff': return `▲ +${m.str} STR`;
    case 'debuff': return m.soot ? '🌫 Soot' : `▼ ${m.weak ? 'Weak' : ''}${m.weak && m.vuln ? '+' : ''}${m.vuln ? 'Vuln' : ''}`;
    case 'summon': return '✚ Summon';
    default: return '?';
  }
}

export function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  switch (m.kind) {
    case 'attack': return `Intends to attack for ${m.dmg + (enemy.str || 0)}${m.hits ? ' × ' + m.hits : ''}`;
    case 'block': return `Intends to gain ${m.block} Block`;
    case 'buff': return `Intends to gain ${m.str} Strength`;
    case 'debuff': return m.soot ? 'Intends to shuffle Soot into your deck' : 'Intends to weaken you';
    case 'summon': return 'Intends to summon a Candle Moth';
    default: return '';
  }
}

/** Pick the encounter for a map node: 1–3 enemies scaled by depth. */
export function rollEncounter(rng, nodeType, depth) {
  if (nodeType === 'boss') return [makeEnemy('abbot', rng, 0)];
  if (nodeType === 'elite') return [makeEnemy(ELITE_POOL[Math.floor(rng() * ELITE_POOL.length)], rng, depth)];
  const count = depth < 2 ? (rng() < 0.6 ? 1 : 2) : 1 + Math.floor(rng() * 3);
  const foes = [];
  for (let i = 0; i < count; i++) {
    const pool = depth < 2 ? NORMAL_POOL.slice(0, 4) : NORMAL_POOL;
    foes.push(makeEnemy(pool[Math.floor(rng() * pool.length)], rng, depth));
  }
  return foes;
}
