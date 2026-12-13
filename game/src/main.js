// main.js — Emberfall's engine: run state, combat rules, room logic, input.
// Rendering lives in render.js; data in cards.js / enemies.js / map.js.

import { STARTER_DECK, RELICS, makeCard, cardDef, needsTarget, rollRewardCards, rollRelic } from './cards.js';
import { makeEnemy, rollEncounter, rollIntent } from './enemies.js';
import { generateMap, MAP_ROWS } from './map.js';
import { renderApp } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const app = document.getElementById('app');
const status = document.getElementById('status');

/** Deterministic RNG so ?seed= runs (and screenshots) are reproducible. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shuffle = (rng, arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const hasRelic = (id) => state.relics.includes(id);

let state = freshState(1);
state.screen = 'title';
state.best = loadBest();

function freshState(seed) {
  return {
    screen: 'map', seed, rng: mulberry32(seed), muted: isMuted(), modal: null, banner: '',
    hp: 72, maxHp: 72, gold: 60, deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], map: null, position: null, floor: 0, runOver: false,
    kills: 0, cardsPlayed: 0, startedAt: Date.now(), candleUsed: false,
    combat: null, reward: null, shop: null, event: null, floaters: [], best: null,
  };
}

function loadBest() {
  try {
    const best = JSON.parse(localStorage.getItem('emberfall-best'));
    // Guard against stale/corrupt saves from older builds.
    if (!best || !Number.isFinite(best.floor) || !Number.isFinite(best.kills)) return null;
    return { floor: best.floor, kills: best.kills, won: Boolean(best.won) };
  } catch { return null; }
}
function saveBest(won) {
  const prev = loadBest();
  const cur = { floor: state.floor, kills: state.kills, won };
  if (!prev || cur.floor > prev.floor || (won && !prev.won)) {
    try { localStorage.setItem('emberfall-best', JSON.stringify(cur)); } catch { /* private mode */ }
    state.best = cur;
  }
}

function render(announce) {
  app.innerHTML = renderApp(state);
  if (announce) status.textContent = announce;
}

function floater(target, text, kind = '') {
  const f = { target, text, kind, id: Math.random() };
  state.floaters.push(f);
  setTimeout(() => { state.floaters = state.floaters.filter((x) => x.id !== f.id); if (state.screen === 'combat') render(); }, 1200);
}

let bannerTimer = null;
function showBanner(text, ms = 1100) {
  state.banner = text;
  render(text);
  // A newer banner replaces the old one instead of being cleared by its timer.
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { state.banner = ''; render(); }, ms);
}

/* ---------------- run & map ---------------- */

function newRun(seed = Math.floor(Math.random() * 1e9)) {
  const best = state.best;
  state = freshState(seed);
  state.best = best;
  state.map = generateMap(state.rng);
  state.screen = 'map';
  sfx.bell();
  render('A new climb begins. Choose your first room.');
}

function enterNode(row, col) {
  const node = row === MAP_ROWS ? state.map.boss : state.map.rows[row][col];
  state.position = { row, col };
  state.floor = row + 1;
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(node.type);
  else if (node.type === 'rest') { state.screen = 'rest'; render('A rest site. Heal, or upgrade a card.'); }
  else if (node.type === 'shop') openShop();
  else if (node.type === 'treasure') openTreasure();
  else openEvent();
}

function backToMap() {
  state.combat = null; state.reward = null; state.shop = null; state.event = null; state.modal = null;
  state.screen = 'map';
  render('Choose the next room.');
}

/* ---------------- combat ---------------- */

function startCombat(nodeType) {
  const enemies = rollEncounter(state.rng, nodeType, state.floor);
  state.combat = {
    nodeType, enemies, turn: 0, busy: false, selectedUid: null,
    drawPile: shuffle(state.rng, state.deck.map((c) => ({ ...c }))),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 0, maxEnergy: 3, block: hasRelic('brasskey') ? 8 : 0,
    str: hasRelic('warbell') ? 1 : 0, vuln: 0, weak: 0,
    log: [`<b>${enemies.map((e) => e.name).join(' + ')}</b> ${enemies.length > 1 ? 'block' : 'blocks'} the way.`],
  };
  state.screen = 'combat';
  if (nodeType === 'boss') { sfx.bell(); showBanner('☠ THE LAST BELL', 1400); }
  else if (nodeType === 'elite') showBanner('♜ ELITE', 1000);
  startPlayerTurn(true);
}

function drawCards(n) {
  const c = state.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = shuffle(state.rng, c.discardPile);
      c.discardPile = [];
      c.log.push('Discard pile shuffled into the draw pile.');
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
  }
}

function startPlayerTurn(first = false) {
  const c = state.combat;
  c.turn++;
  c.block = first ? c.block : 0;
  c.energy = c.maxEnergy + (first && hasRelic('stormjar') ? 1 : 0);
  c.selectedUid = null;
  drawCards(5 + (first && hasRelic('glasseye') ? 1 : 0));
  c.busy = false;
  render(`Turn ${c.turn}. ${c.energy} energy.`);
}

function damageEnemy(enemy, raw, idx) {
  let dmg = raw;
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  dmg -= blocked;
  enemy.hp -= dmg;
  floater(idx, blocked && !dmg ? `🛡 blocked` : `-${dmg}`, 'hurt');
  if (dmg > 0) sfx.hit(); else sfx.block();
  if (enemy.hp <= 0) {
    state.kills++;
    state.combat.log.push(`<b>${enemy.name}</b> dissolves into the flood.`);
    sfx.death();
  }
}

function damagePlayer(raw) {
  const c = state.combat;
  let dmg = raw;
  if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(c.block, dmg);
  c.block -= blocked;
  dmg -= blocked;
  state.hp -= dmg;
  floater('player', dmg > 0 ? `-${dmg}` : '🛡 blocked', dmg > 0 ? 'hurt' : 'blockf');
  if (dmg > 0) sfx.hurt(); else sfx.block();
  if (state.hp <= 0 && hasRelic('soulcandle') && !state.candleUsed) {
    state.candleUsed = true;
    state.hp = 1;
    c.log.push('🕯 The Soul Candle flares — you refuse to go out!');
    floater('player', '🕯 REVIVED', 'heal');
    sfx.relic();
  }
}

function playCard(card, targetIdx = null) {
  const c = state.combat;
  const d = cardDef(card);
  if (d.unplayable || d.cost > c.energy || c.busy) return;
  c.energy -= d.cost;
  c.hand = c.hand.filter((x) => x.uid !== card.uid);
  (d.exhaust ? c.exhaustPile : c.discardPile).push(card);
  c.selectedUid = null;
  state.cardsPlayed++;
  sfx.card();
  if (d.self) { state.hp = Math.max(1, state.hp - d.self); floater('player', `-${d.self}`, 'hurt'); }
  if (d.block) { c.block += d.block; floater('player', `🛡 +${d.block}`, 'blockf'); sfx.block(); }
  if (d.str) { c.str += d.str; floater('player', `▲ +${d.str} STR`, 'heal'); }
  if (d.energy) { c.energy += d.energy; floater('player', `⚡ +${d.energy}`, 'heal'); }
  if (d.heal) { state.hp = Math.min(state.maxHp, state.hp + d.heal); floater('player', `❤ +${d.heal}`, 'heal'); }
  if (d.draw) drawCards(d.draw);

  const targets = d.aoe ? c.enemies.map((e, i) => i) : targetIdx !== null ? [targetIdx] : [];
  for (const i of targets) {
    const e = c.enemies[i];
    if (!e || e.hp <= 0) continue;
    if (d.vuln) e.vuln += d.vuln;
    if (d.weak) e.weak += d.weak;
    if (d.poison) { e.poison += d.poison; floater(i, `☠ +${d.poison}`, 'heal'); sfx.poison(); }
    if (d.dmg) {
      for (let h = 0; h < (d.hits || 1) && e.hp > 0; h++) {
        let dmg = d.dmg + c.str;
        if (c.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
        damageEnemy(e, dmg, i);
      }
    }
  }
  c.enemies = c.enemies.filter((e) => e.hp > 0);
  c.log.push(`You play <b>${d.name}</b>.`);
  if (!c.enemies.length) return winCombat();
  render();
}

function endTurn() {
  const c = state.combat;
  if (!c || c.busy) return;
  c.busy = true;
  c.selectedUid = null;
  c.discardPile.push(...c.hand);
  c.hand = [];
  sfx.turn();
  render('Enemy turn.');
  setTimeout(enemyTurn, 550);
}

function enemyTurn() {
  const c = state.combat;
  if (!c) return;
  // Poison ticks before each enemy acts, ignoring Block.
  for (let i = c.enemies.length - 1; i >= 0; i--) {
    const e = c.enemies[i];
    if (e.poison > 0) {
      e.hp -= e.poison;
      floater(i, `☠ -${e.poison}`, 'heal');
      sfx.poison();
      e.poison--;
      if (e.hp <= 0) { state.kills++; c.log.push(`<b>${e.name}</b> succumbs to poison.`); c.enemies.splice(i, 1); }
    }
  }
  if (!c.enemies.length) return winCombat();
  render();

  let delay = 450;
  c.enemies.forEach((e, i) => {
    setTimeout(() => {
      if (state.screen !== 'combat' || e.hp <= 0) return;
      e.block = 0;
      const m = e.intent;
      if (m.kind === 'attack') {
        for (let h = 0; h < (m.hits || 1); h++) {
          let dmg = m.dmg + e.str;
          if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
          damagePlayer(dmg);
          if (hasRelic('thornmail')) damageEnemy(e, 3, i);
        }
        c.log.push(`<b>${e.name}</b> attacks.`);
      } else if (m.kind === 'block') { e.block += m.block; floater(i, `🛡 +${m.block}`, 'blockf'); }
      else if (m.kind === 'buff') { e.str += m.str; floater(i, `▲ +${m.str} STR`, 'hurt'); }
      else if (m.kind === 'debuff') {
        if (m.weak) c.weak += m.weak;
        if (m.vuln) c.vuln += m.vuln;
        if (m.soot) { c.discardPile.push(makeCard('soot')); floater('player', '🌫 Soot!', 'hurt'); }
        c.log.push(`<b>${e.name}</b> hexes you.`);
      } else if (m.kind === 'summon' && c.enemies.length < 3) {
        c.enemies.push(makeEnemy('moth', state.rng, state.floor));
        c.log.push(`<b>${e.name}</b> calls a Candle Moth to the flame.`);
      }
      e.intent = rollIntent(e, state.rng);
      c.enemies = c.enemies.filter((x) => x.hp > 0);
      render();
      if (state.hp <= 0) loseRun();
      else if (!c.enemies.length) winCombat();
    }, delay);
    delay += 650;
  });

  setTimeout(() => {
    if (state.screen !== 'combat' || state.hp <= 0) return;
    if (!c.enemies.length) return winCombat();
    if (c.vuln > 0) c.vuln--;
    if (c.weak > 0) c.weak--;
    c.enemies.forEach((e) => { if (e.vuln > 0) e.vuln--; if (e.weak > 0) e.weak--; });
    startPlayerTurn();
  }, delay + 250);
}

function winCombat() {
  const c = state.combat;
  if (!c || state.screen !== 'combat') return;
  const nodeType = c.nodeType;
  state.combat = null;
  if (hasRelic('emberheart')) state.hp = Math.min(state.maxHp, state.hp + 6);
  if (nodeType === 'boss') {
    state.screen = 'victory';
    state.runOver = true;
    saveBest(true);
    sfx.victory(); sfx.bell();
    render('Victory! The Last Bell rings.');
    return;
  }
  let gold = nodeType === 'elite' ? 55 + Math.floor(state.rng() * 30) : 18 + Math.floor(state.rng() * 22) + state.floor * 2;
  if (hasRelic('coinpurse')) gold = Math.round(gold * 1.4);
  state.gold += gold;
  const relic = nodeType === 'elite' ? rollRelic(state.rng, state.relics) : null;
  if (relic) { state.relics.push(relic); sfx.relic(); }
  sfx.coin();
  state.reward = { gold, relic, cards: rollRewardCards(state.rng, 3, nodeType === 'elite') };
  state.screen = 'reward';
  render(`Victory. ${gold} gold. Choose a card.`);
}

function loseRun() {
  state.screen = 'defeat';
  state.runOver = true;
  state.combat = null;
  saveBest(false);
  sfx.death();
  render('The lantern goes out.');
}

/* ---------------- rooms ---------------- */

function openTreasure() {
  const relic = rollRelic(state.rng, state.relics);
  const gold = 40 + Math.floor(state.rng() * 40);
  state.gold += gold;
  if (relic) state.relics.push(relic);
  sfx.relic(); sfx.coin();
  state.event = {
    icon: '🎁', title: 'A Sunken Strongbox',
    body: `The lock rusted open years ago. Inside: <b style="color:var(--ember2)">🪙 ${gold} gold</b>${relic ? ` and the <b style="color:var(--ember2)">${RELICS[relic].icon} ${RELICS[relic].name}</b> — ${RELICS[relic].text}` : ', and a smell of old incense'}.`,
    choices: [{ label: 'Take it all and climb →', hint: 'No trap. This time.', apply: backToMap }],
  };
  state.screen = 'event';
  render('Treasure!');
}

function openShop() {
  const ids = rollRewardCards(state.rng, 3, true);
  const price = (id) => ({ common: 45, uncommon: 75, rare: 130 }[cardDef({ id }).rarity] || 60) + Math.floor(state.rng() * 16);
  const relicId = rollRelic(state.rng, state.relics);
  state.shop = {
    cards: ids.map((id) => ({ id, price: price(id), sold: false })),
    relic: relicId ? { id: relicId, price: 150, sold: false } : null,
    removePrice: 75,
  };
  state.screen = 'shop';
  render('The merchant grins with too many teeth.');
}

const EVENTS = [
  () => ({
    icon: '🕯', title: 'The Candle Shrine',
    body: 'A hundred candles burn under water, impossibly. One space is empty, shaped exactly like your lantern.',
    choices: [
      { label: '🙏 Pray — heal 14 HP', hint: 'The flames lean toward you, kind.', apply: () => { state.hp = Math.min(state.maxHp, state.hp + 14); backToMap(); } },
      { label: '🩸 Offer blood — lose 8 HP, gain a relic', hint: 'The shrine always pays its debts.', disabled: state.hp <= 8, apply: () => { state.hp -= 8; const r = rollRelic(state.rng, state.relics); if (r) state.relics.push(r); sfx.relic(); backToMap(); } },
    ],
  }),
  () => ({
    icon: '📜', title: 'A Waterlogged Ledger',
    body: 'Names, debts, and one page that is simply a very good idea for a card.',
    choices: [
      { label: '✍ Copy the idea — gain a random card', hint: 'It might be brilliant. It might be Soot-adjacent.', apply: () => { state.deck.push(makeCard(rollRewardCards(state.rng, 1, true)[0])); backToMap(); } },
      { label: '🪙 Sell it to the flood — gain 55 gold', hint: 'The water pays promptly.', apply: () => { state.gold += 55; sfx.coin(); backToMap(); } },
    ],
  }),
  () => ({
    icon: '🎲', title: 'The Gambler’s Ghost',
    body: '“One roll, Keeper. Win, and I’ll show you where the abbey hid its purse.”',
    choices: [
      { label: '🎲 Bet 40 gold — 60% to win 100', hint: 'He is transparent. So are the dice.', disabled: state.gold < 40, apply: () => { state.gold += state.rng() < 0.6 ? 60 : -40; sfx.coin(); backToMap(); } },
      { label: '🚶 Walk away', hint: 'The ghost shrugs and fades.', apply: backToMap },
    ],
  }),
  () => ({
    icon: '🪞', title: 'The Mirror Pool',
    body: 'Your reflection is holding a card you do not own, and offering to trade.',
    choices: [
      { label: '🔨 Let it sharpen a card — upgrade one', hint: 'Choose the card in your deck.', apply: () => { state.modal = 'upgrade'; state.screen = 'event'; render(); } },
      { label: '💧 Drink — heal 8 HP, gain a Soot', hint: 'It tastes of pennies and endings.', apply: () => { state.hp = Math.min(state.maxHp, state.hp + 8); state.deck.push(makeCard('soot')); backToMap(); } },
    ],
  }),
];

function openEvent() {
  state.event = EVENTS[Math.floor(state.rng() * EVENTS.length)]();
  state.screen = 'event';
  render(state.event.title);
}

/* ---------------- input ---------------- */

function clickCard(uid) {
  const c = state.combat;
  const card = c.hand.find((x) => x.uid === uid);
  if (!card) return;
  const d = cardDef(card);
  if (d.unplayable || d.cost > c.energy || c.busy) return;
  if (needsTarget(card) && c.enemies.length > 1) {
    c.selectedUid = c.selectedUid === uid ? null : uid;
    sfx.card();
    render(`${d.name} selected. Choose a target.`);
  } else {
    playCard(card, c.enemies.length ? 0 : null);
  }
}

const actions = {
  'new-run': () => newRun(),
  'title': () => { state.screen = 'title'; state.best = loadBest(); render(); },
  'node': (el) => enterNode(+el.dataset.row, +el.dataset.col),
  'card': (el) => clickCard(+el.dataset.uid),
  'enemy': (el) => {
    const c = state.combat;
    if (!c || c.selectedUid === null) return;
    const card = c.hand.find((x) => x.uid === c.selectedUid);
    if (card) playCard(card, +el.dataset.idx);
  },
  'end-turn': () => endTurn(),
  'reward-card': (el) => { state.deck.push(makeCard(el.dataset.uid)); sfx.card(); backToMap(); },
  'reward-skip': () => backToMap(),
  'rest-heal': () => { state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.3)); sfx.relic(); backToMap(); },
  'rest-upgrade': () => { state.modal = 'upgrade'; render(); },
  'shop-card': (el) => {
    const item = state.shop.cards.find((x) => x.id === el.dataset.uid && !x.sold);
    if (!item || state.gold < item.price) return;
    state.gold -= item.price; item.sold = true;
    state.deck.push(makeCard(item.id)); sfx.coin(); render();
  },
  'shop-relic': () => {
    const r = state.shop.relic;
    if (!r || r.sold || state.gold < r.price) return;
    state.gold -= r.price; r.sold = true;
    state.relics.push(r.id); sfx.relic(); render();
  },
  'shop-remove': () => { if (state.gold >= state.shop.removePrice) { state.modal = 'remove'; render(); } },
  'leave': () => backToMap(),
  'event': (el) => state.event.choices[+el.dataset.idx].apply(),
  'deck': () => { state.modal = 'deck'; render(); },
  'help': () => { state.modal = 'help'; render(); },
  'mute': () => { state.muted = toggleMute(); render(); },
  'close-modal': () => {
    const was = state.modal;
    state.modal = null;
    if (was === 'upgrade' && state.screen === 'event') return backToMap();
    render();
  },
  'modal-card': (el) => {
    const card = state.deck.find((x) => x.uid === +el.dataset.uid);
    if (!card) return;
    if (state.modal === 'upgrade') { card.upgraded = true; sfx.relic(); state.modal = null; backToMap(); }
    else if (state.modal === 'remove') {
      state.gold -= state.shop.removePrice;
      state.shop.removePrice += 25;
      state.deck = state.deck.filter((x) => x.uid !== card.uid);
      state.modal = null; sfx.coin(); render();
    }
  },
};

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el && !el.disabled && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (state.modal) actions['close-modal']();
    else if (state.combat) { state.combat.selectedUid = null; render(); }
    return;
  }
  if (state.screen !== 'combat' || state.modal || !state.combat) return;
  if (/^[1-9]$/.test(ev.key)) {
    const card = state.combat.hand[+ev.key - 1];
    if (card) clickCard(card.uid);
  } else if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    endTurn();
  }
});

/* ---------------- screenshot scenes (?shot=…&seed=…) ---------------- */

function setupShot(name, seed) {
  newRun(seed);
  state.hp = 54; state.gold = 137;
  state.relics = ['emberheart', 'warbell', 'glasseye'];
  state.deck.push(makeCard('twin'), makeCard('venom'), makeCard('stoke'), makeCard('sweep', true), makeCard('nova'));
  if (name === 'map') {
    state.position = { row: 3, col: 1 };
    state.floor = 4;
    state.map.rows.slice(0, 4).forEach((row) => row.forEach((n) => { if (n.row < 3) n.done = true; }));
    state.map.rows[3][1].done = true;
    state.screen = 'map';
  } else if (name === 'reward') {
    state.floor = 5;
    state.relics.push('thornmail');
    state.reward = { gold: 84, relic: 'thornmail', cards: ['flurry', 'aegis', 'plague'] };
    state.screen = 'reward';
  } else {
    const boss = name === 'boss';
    state.floor = boss ? 9 : 5;
    state.combat = {
      nodeType: boss ? 'boss' : 'battle', turn: 3, busy: false, selectedUid: null,
      enemies: boss
        ? [makeEnemy('moth', state.rng, 4), makeEnemy('abbot', state.rng, 0)]
        : [makeEnemy('hound', state.rng, 3), makeEnemy('wraith', state.rng, 3), makeEnemy('knight', state.rng, 3)],
      drawPile: state.deck.slice(0, 7), discardPile: state.deck.slice(7, 10), exhaustPile: [],
      hand: ['strike', 'twin', 'brace', 'venom', 'kindle'].map((id) => makeCard(id)),
      energy: 3, maxEnergy: 3, block: 9, str: 2, vuln: 0, weak: 0,
      log: ['You play <b>Stoke the Flame</b>.'],
    };
    if (boss) { state.combat.enemies[1].hp = 96; state.combat.enemies[1].poison = 5; state.combat.enemies[1].vuln = 2; }
    else { state.combat.enemies[1].poison = 4; state.combat.enemies[2].block = 12; }
    state.screen = 'combat';
  }
  render();
}

const params = new URLSearchParams(location.search);
if (params.has('shot')) setupShot(params.get('shot'), +(params.get('seed') || 7));
else render();
