// map.js — generates the branching reliquary map: 8 rows of rooms that fan out
// and reconverge on the boss. The player picks a path; every run draws a new road.

export const NODE_META = {
  battle:   { icon: '⚔', label: 'Battle', hint: 'Fight for gold and a card' },
  elite:    { icon: '♜', label: 'Elite', hint: 'A hard fight — win a relic' },
  event:    { icon: '?', label: 'Mystery', hint: 'Something glimmers in the dark' },
  rest:     { icon: '🏕', label: 'Rest Site', hint: 'Heal, or upgrade a card' },
  shop:     { icon: '🪙', label: 'Merchant', hint: 'Buy cards, relics, or remove a card' },
  treasure: { icon: '🎁', label: 'Treasure', hint: 'A free relic, no strings' },
  boss:     { icon: '☠', label: 'The Last Bell', hint: 'Ring it, or be rung' },
};

export const MAP_ROWS = 8; // rows 0..7, then the boss row

/**
 * Returns { rows: Node[][], boss: Node } where Node = { row, col, type, next: [col…], done }.
 * Edges only connect a node to nearby columns in the next row, so paths weave.
 */
export function generateMap(rng) {
  const rows = [];
  for (let row = 0; row < MAP_ROWS; row++) {
    const width = row === 0 ? 3 : 3 + Math.floor(rng() * 2); // 3–4 rooms
    const nodes = [];
    for (let col = 0; col < width; col++) {
      nodes.push({ row, col, type: rollNodeType(rng, row), next: [], done: false });
    }
    rows.push(nodes);
  }
  // Guarantee the run's shape: open with fights, breathe before the boss.
  rows[0].forEach((n) => (n.type = 'battle'));
  rows[MAP_ROWS - 1][0].type = 'rest';
  if (!rows.flat().some((n) => n.type === 'shop')) rows[4][0].type = 'shop';
  if (!rows.flat().some((n) => n.type === 'treasure')) rows[5][rows[5].length - 1].type = 'treasure';

  for (let row = 0; row < MAP_ROWS - 1; row++) {
    const cur = rows[row], nxt = rows[row + 1];
    cur.forEach((node, i) => {
      const center = Math.round((i / Math.max(1, cur.length - 1)) * (nxt.length - 1));
      const targets = new Set([center]);
      if (rng() < 0.55 && center > 0) targets.add(center - 1);
      if (rng() < 0.55 && center < nxt.length - 1) targets.add(center + 1);
      node.next = [...targets].sort((a, b) => a - b);
    });
    // No orphan rooms: every next-row node gets at least one incoming edge.
    nxt.forEach((node, j) => {
      if (!cur.some((n) => n.next.includes(j))) {
        const nearest = cur.reduce((best, n, i) => (Math.abs(i - j) < Math.abs(best - j) ? i : best), 0);
        cur[nearest].next.push(j);
        cur[nearest].next.sort((a, b) => a - b);
      }
    });
  }
  const boss = { row: MAP_ROWS, col: 0, type: 'boss', next: [], done: false };
  rows[MAP_ROWS - 1].forEach((n) => (n.next = [0]));
  return { rows, boss };
}

function rollNodeType(rng, row) {
  const roll = rng();
  if (row >= 3 && roll < 0.14) return 'elite';
  if (roll < 0.52) return 'battle';
  if (roll < 0.68) return 'event';
  if (roll < 0.79) return 'rest';
  if (roll < 0.90) return 'shop';
  return 'treasure';
}

/** Columns the player may move to from their current position (null = run start). */
export function reachableCols(map, position) {
  if (!position) return map.rows[0].map((n) => n.col);
  if (position.row === MAP_ROWS - 1) return [0]; // the boss
  return map.rows[position.row][position.col].next;
}
