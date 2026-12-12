// render.js — every screen of Emberfall as HTML strings.
// main.js owns the state and re-renders after each action; buttons carry
// data-act attributes that main.js handles with one delegated listener.

import { cardDef, RELICS } from './cards.js';
import { intentLabel, intentText } from './enemies.js';
import { NODE_META, MAP_ROWS, reachableCols } from './map.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** One card face. opts: { act, uid, key, disabled, selected, angle, price, sold } */
export function cardFace(card, opts = {}) {
  const d = cardDef(card);
  const tag = opts.act ? 'button' : 'div';
  const attrs = opts.act ? ` data-act="${opts.act}" data-uid="${card.uid}"` : '';
  const style = opts.angle ? ` style="transform:rotate(${opts.angle}deg) translateY(${Math.abs(opts.angle) * 1.6}px)"` : '';
  return `<${tag} class="card ${d.type} ${d.rarity}${card.upgraded ? ' upgraded' : ''}${opts.selected ? ' selected' : ''}${opts.sold ? ' soldout' : ''}"${attrs}${style}${opts.disabled ? ' disabled' : ''} aria-label="${esc(d.name)}, cost ${d.cost}. ${esc(d.text)}">
    <span class="cost">${d.unplayable ? '✕' : d.cost}</span>
    <span class="cname">${esc(d.name)}</span>
    <span class="cicon">${d.icon}</span>
    <span class="ctype">${d.rarity === 'starter' ? '' : d.rarity + ' · '}${d.type}</span>
    <span class="ctext">${esc(d.text)}</span>
    ${opts.key ? `<span class="key">${opts.key}</span>` : ''}
  </${tag}>${opts.price !== undefined ? `<div class="price">🪙 ${opts.price}</div>` : ''}`;
}

function statusBadges(e) {
  const b = [];
  if (e.block > 0) b.push(`<span class="badge block">🛡 ${e.block} Block</span>`);
  if (e.str > 0) b.push(`<span class="badge str">▲ ${e.str} Strength</span>`);
  if (e.vuln > 0) b.push(`<span class="badge vuln">◎ Vulnerable ${e.vuln}</span>`);
  if (e.weak > 0) b.push(`<span class="badge weak">▼ Weak ${e.weak}</span>`);
  if (e.poison > 0) b.push(`<span class="badge poison">☠ Poison ${e.poison}</span>`);
  return `<div class="badges">${b.join('')}</div>`;
}

export function topBar(state) {
  if (state.screen === 'title') return '';
  const relics = state.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</span>`).join('');
  return `<header class="topbar">
    <div class="logo">🏮 EMBERFALL<small>RELIQUARY OF THE LAST LANTERN</small></div>
    <span class="stat">❤</span>
    <div class="hpbar"><i style="width:${Math.max(0, (state.hp / state.maxHp) * 100)}%"></i><span>${state.hp} / ${state.maxHp}</span></div>
    <span class="stat">🪙 <b>${state.gold}</b></span>
    <span class="stat">🗺 Floor <b>${state.floor}</b> / ${MAP_ROWS + 1}</span>
    <span class="stat">🂠 Deck <b>${state.deck.length}</b></span>
    <div class="relics">${relics}</div>
    <button class="barbtn" data-act="deck">View Deck</button>
    <button class="barbtn" data-act="help">? Help</button>
    <button class="barbtn" data-act="mute">${state.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

export function titleScreen(state) {
  return `<section class="title-hero">
    <span class="lantern">🏮</span>
    <h1>EMBERFALL</h1>
    <div class="sub">RELIQUARY OF THE LAST LANTERN</div>
    <p>The flood took the abbey, the bells, and every flame but one. You are the Lantern Keeper.
       Climb the drowned reliquary room by room, build a deck from what the water left behind,
       and ring the Last Bell before the dark does.</p>
    <button class="bigbtn" data-act="new-run">▶ Begin the Climb</button>
    <button class="ghostbtn" data-act="help">How to Play</button>
    ${state.best ? `<p style="margin-top:10px">🏆 Best run: floor ${state.best.floor}${state.best.won ? ' — the bell was rung!' : ''} · ${state.best.kills} foes felled</p>` : ''}
    <div class="feature-row">
      <div class="feature"><span class="ic">🗺</span><b>Choose your road</b><span>Branching map of battles, elites, merchants, rest sites and mysteries — every run draws a new one.</span></div>
      <div class="feature"><span class="ic">🂠</span><b>Build the deck</b><span>25 cards that combine: poison, Strength, Block engines, energy loops. Draft after every fight.</span></div>
      <div class="feature"><span class="ic">⚔</span><b>Read the intent</b><span>Enemies telegraph their next move. Block the big hit, or race them down — your call.</span></div>
      <div class="feature"><span class="ic">☠</span><b>Ring the bell</b><span>Elites guard relics. At the top waits the Abbot of the Last Bell, and he enrages.</span></div>
    </div>
    <p class="keys">Mouse / touch: click a card, then a target &nbsp;·&nbsp; <kbd>1</kbd>–<kbd>9</kbd> pick a card &nbsp;·&nbsp; <kbd>Enter</kbd> end turn &nbsp;·&nbsp; <kbd>Esc</kbd> cancel</p>
  </section>`;
}

function nodePos(map, node) {
  if (node.type === 'boss') return { x: 50, y: 7 };
  const width = map.rows[node.row].length;
  return { x: ((node.col + 0.5) / width) * 84 + 8, y: 90 - node.row * (74 / (MAP_ROWS - 1)) };
}

export function mapScreen(state) {
  const { map, position } = state;
  const open = reachableCols(map, position);
  const nextRow = position ? position.row + 1 : 0;
  let lines = '';
  const allRows = [...map.rows, [map.boss]];
  for (let r = 0; r < MAP_ROWS; r++) {
    for (const node of map.rows[r]) {
      const from = nodePos(map, node);
      for (const col of node.next) {
        const target = allRows[r + 1][col];
        const to = nodePos(map, target);
        const taken = node.done && target.done || (position && position.row === r && position.col === node.col && target.done);
        lines += `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="${taken ? 'taken' : ''}"/>`;
      }
    }
  }
  let nodes = '';
  const renderNode = (node) => {
    const p = nodePos(map, node);
    const isHere = position && position.row === node.row && position.col === node.col;
    const isOpen = node.row === nextRow && open.includes(node.col) && !state.runOver;
    const meta = NODE_META[node.type];
    return `<button class="node ${node.type}${node.done ? ' done' : ''}${isHere ? ' here' : ''}${isOpen ? ' open' : ''}"
      style="left:${p.x}%;top:${p.y}%" ${isOpen ? `data-act="node" data-row="${node.row}" data-col="${node.col}"` : 'disabled'}
      title="${meta.label} — ${meta.hint}" aria-label="${meta.label}: ${meta.hint}">${node.done && !isHere ? '✓' : meta.icon}<small>${meta.label}</small></button>`;
  };
  map.rows.flat().forEach((n) => (nodes += renderNode(n)));
  nodes += renderNode(map.boss);
  const legend = Object.values(NODE_META).map((m) => `<span>${m.icon} ${m.label}</span>`).join('');
  return `<div class="maphead"><h2>🗺 The Drowned Reliquary</h2>
    <p>${position ? 'The water rises behind you. Choose the next room — there is no way back down.' : 'Pick your first room. The glowing doors are open to you.'}</p></div>
    <div class="mapwrap"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}</div>
    <div class="legend">${legend}</div>`;
}

export function combatScreen(state) {
  const c = state.combat;
  const selected = c.hand.find((card) => card.uid === c.selectedUid);
  const foes = c.enemies.map((e, i) => {
    const m = e.intent;
    const intentClass = !m ? '' : m.kind === 'attack' ? '' : m.kind === 'buff' ? 'buff' : 'calm';
    const floaters = state.floaters.filter((f) => f.target === i)
      .map((f) => `<span class="floater ${f.kind}">${esc(f.text)}</span>`).join('');
    return `<button class="foe${e.boss ? ' boss' : ''}${selected ? ' targetable' : ''}" data-act="enemy" data-idx="${i}"
      style="--hue:${e.hue}" title="${esc(intentText(e))}" aria-label="${esc(e.name)}, ${e.hp} HP. ${esc(intentText(e))}">
      ${floaters}
      <span class="intent ${intentClass}">${intentLabel(e)}</span>
      <span class="body">${e.glyph}</span>
      <span class="shadow"></span>
      <span class="name">${esc(e.name)}${e.enraged ? ' 🔥' : ''}</span>
      <span class="foehp" style="display:block"><i style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></i><span>❤ ${e.hp} / ${e.maxHp}</span></span>
      ${statusBadges(e)}
    </button>`;
  }).join('');
  const heroFloaters = state.floaters.filter((f) => f.target === 'player')
    .map((f) => `<span class="floater ${f.kind}">${esc(f.text)}</span>`).join('');
  const mid = (c.hand.length - 1) / 2;
  const hand = c.hand.map((card, i) => {
    const d = cardDef(card);
    const playable = !d.unplayable && d.cost <= c.energy && !c.busy;
    return cardFace(card, { act: 'card', key: i + 1, disabled: !playable, selected: card.uid === c.selectedUid, angle: (i - mid) * 3.2 });
  }).join('');
  const log = c.log.slice(-4).map((l) => `<div>${l}</div>`).join('');
  return `<section class="arena">
      <div class="combatlog"><b>Turn ${c.turn}</b>${log}</div>
      ${state.banner ? `<div class="banner"><span>${esc(state.banner)}</span></div>` : ''}
      <div class="hero">${heroFloaters}<div class="body">🏮</div><div class="shadow"></div>
        <div class="name">Lantern Keeper</div>${statusBadges({ block: c.block, str: c.str, vuln: c.vuln, weak: c.weak, poison: 0 })}</div>
      <div class="foes">${foes}</div>
    </section>
    <div class="handbar">
      <div class="energy"><div class="orb">⚡${c.energy}/${c.maxEnergy}</div><small>ENERGY</small></div>
      <div class="hand">${hand || '<p style="color:var(--dim);padding-bottom:60px">Your hand is empty — end the turn.</p>'}</div>
      <div class="piles">
        <div class="pile">🂠 Draw<br><b>${c.drawPile.length}</b></div>
        <div class="pile">♻ Discard<br><b>${c.discardPile.length}</b></div>
        <button class="endturn" data-act="end-turn" ${c.busy ? 'disabled' : ''}>End Turn ⏎</button>
      </div>
    </div>
    <p class="hintline">${selected
      ? `🎯 <b>${esc(cardDef(selected).name)}</b> — click an enemy to strike, or press <kbd>Esc</kbd> to cancel.`
      : 'Click a card to play it. Watch the <b>intent</b> above each enemy — that is what lands next.'}</p>`;
}

export function rewardScreen(state) {
  const r = state.reward;
  const cards = r.cards.map((id) => cardFace({ uid: id, id, upgraded: false }, { act: 'reward-card' })).join('');
  return `<section class="panel"><h2>✦ Victory ✦</h2>
    <p>The room falls quiet. You pocket <b style="color:var(--ember2)">🪙 ${r.gold} gold</b>${r.relic ? ` and claim the <b style="color:var(--ember2)">${RELICS[r.relic].icon} ${RELICS[r.relic].name}</b> — ${RELICS[r.relic].text}` : ''}.</p>
    <p>Choose a card to add to your deck:</p>
    <div class="cardrow">${cards}</div>
    <button class="ghostbtn" data-act="reward-skip">Skip — keep the deck lean</button></section>`;
}

export function restScreen(state) {
  return `<section class="panel"><h2>🏕 Rest Site</h2>
    <p>A dry ledge above the waterline. The lantern steadies. You may do <b>one</b> thing:</p>
    <button class="choice" data-act="rest-heal">🛏 Rest — heal ${Math.round(state.maxHp * 0.3)} HP<small>Wake at ${Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.3))} / ${state.maxHp} HP.</small></button>
    <button class="choice" data-act="rest-upgrade">🔨 Smith — upgrade a card<small>Upgraded cards hit harder, block more, and glow a little.</small></button></section>`;
}

export function shopScreen(state) {
  const s = state.shop;
  const cards = s.cards.map((item) =>
    `<div>${cardFace({ uid: item.id, id: item.id, upgraded: false }, { act: 'shop-card', disabled: item.sold || state.gold < item.price, sold: item.sold, price: item.sold ? 'SOLD' : item.price })}</div>`).join('');
  const relic = s.relic ? `<button class="choice" data-act="shop-relic" ${s.relic.sold || state.gold < s.relic.price ? 'disabled' : ''}>
    ${RELICS[s.relic.id].icon} <b>${RELICS[s.relic.id].name}</b> — 🪙 ${s.relic.sold ? 'SOLD' : s.relic.price}<small>${RELICS[s.relic.id].text}</small></button>` : '';
  return `<section class="panel" style="max-width:980px"><h2>🪙 The Drowned Merchant</h2>
    <p>“Gold spends the same wet or dry, Keeper.” &nbsp; You carry <b style="color:var(--ember2)">🪙 ${state.gold}</b>.</p>
    <div class="cardrow">${cards}</div>
    ${relic}
    <button class="choice" data-act="shop-remove" ${state.gold < s.removePrice ? 'disabled' : ''}>✂ Card removal — 🪙 ${s.removePrice}<small>Thin the deck: remove one card forever. Lean decks draw their best cards more often.</small></button>
    <button class="bigbtn" data-act="leave">Leave the shop →</button></section>`;
}

export function eventScreen(state) {
  const ev = state.event;
  const choices = ev.choices.map((ch, i) =>
    `<button class="choice" data-act="event" data-idx="${i}" ${ch.disabled ? 'disabled' : ''}>${ch.label}<small>${ch.hint}</small></button>`).join('');
  return `<section class="panel"><h2>${ev.icon} ${ev.title}</h2><p>${ev.body}</p>${choices}</section>`;
}

export function endScreen(state) {
  const won = state.screen === 'victory';
  const mins = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
  return `<section class="panel">
    <div style="font-size:84px">${won ? '🔔' : '🌊'}</div>
    <h2>${won ? 'The Last Bell Rings!' : 'The Lantern Goes Out'}</h2>
    <p>${won
      ? 'The Abbot folds into the flood like a closing book. Above the reliquary, dawn — and every window in the drowned abbey lights at once.'
      : `The water closes over floor ${state.floor}. Somewhere below, a bell tolls once for the Keeper.`}</p>
    <p>🗺 Floor reached <b>${state.floor}</b> · ⚔ Foes felled <b>${state.kills}</b> · 🂠 Cards played <b>${state.cardsPlayed}</b> ·
       🏺 Relics <b>${state.relics.length}</b> · 🪙 Gold <b>${state.gold}</b> · ⏱ ${mins} min</p>
    <button class="bigbtn" data-act="new-run">▶ Climb Again</button>
    <button class="ghostbtn" data-act="title">Title Screen</button></section>`;
}

export function modalView(state) {
  if (!state.modal) return '';
  if (state.modal === 'help') {
    return `<div class="modalback"><div class="modal"><h2>🏮 How to Play</h2>
      <p class="sub">A roguelike deckbuilder in one climb. Death is permanent; the map, deck and relics are new every run.</p>
      <div style="text-align:left;line-height:1.65;color:var(--dim);font-size:16px">
      <p>🗺 <b style="color:var(--ink)">The map.</b> Pick a glowing room. Battles pay gold and a card draft; elites and treasure grant relics; rest sites heal or upgrade; the merchant sells cards and removes your worst ones. The ☠ at the top is the boss.</p>
      <p>⚡ <b style="color:var(--ink)">Combat.</b> Each turn you draw 5 cards and gain 3 Energy. Click a card (or press its number), then click an enemy if it needs a target. Block absorbs damage but resets each turn. End your turn and the enemies act.</p>
      <p>⚔ <b style="color:var(--ink)">Intents.</b> The pill above each enemy is its next move — ⚔ attack, 🛡 block, ▲ buff, ▼ debuff. Plan around it: block the 20, ignore the 4.</p>
      <p>☠ <b style="color:var(--ink)">Statuses.</b> Vulnerable takes +50% damage, Weak deals −25%, Poison ticks down at turn start ignoring Block, Strength adds to every hit.</p>
      <p>🂠 <b style="color:var(--ink)">Deckbuilding.</b> A lean deck beats a fat one. Skip rewards, remove starter cards, and build around a plan: poison, Strength multi-hits, or an unbreakable Block wall.</p></div>
      <p style="text-align:center;margin-top:16px"><button class="bigbtn" data-act="close-modal">Back to the climb</button></p></div></div>`;
  }
  const picking = state.modal === 'upgrade' || state.modal === 'remove';
  const cards = state.deck.map((card) => {
    const d = cardDef(card);
    const disabled = state.modal === 'upgrade' && (card.upgraded || !d.up);
    return cardFace(card, picking ? { act: 'modal-card', disabled } : {});
  }).join('');
  const titles = { deck: '🂠 Your Deck', upgrade: '🔨 Choose a card to upgrade', remove: '✂ Choose a card to remove forever' };
  return `<div class="modalback"><div class="modal"><h2>${titles[state.modal]}</h2>
    <p class="sub">${state.deck.length} cards${state.relics.length ? ' · Relics: ' + state.relics.map((id) => RELICS[id].icon + ' ' + RELICS[id].name).join(', ') : ''}</p>
    <div class="deckgrid">${cards}</div>
    <p style="text-align:center;margin-top:18px"><button class="ghostbtn" data-act="close-modal">${picking ? 'Cancel' : 'Close'}</button></p></div></div>`;
}

export function renderApp(state) {
  const screens = { title: titleScreen, map: mapScreen, combat: combatScreen, reward: rewardScreen,
    rest: restScreen, shop: shopScreen, event: eventScreen, victory: endScreen, defeat: endScreen };
  return topBar(state) + (screens[state.screen] || titleScreen)(state) + modalView(state);
}
