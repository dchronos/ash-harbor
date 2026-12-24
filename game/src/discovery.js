// Discovery system for lost harbor relics (drifting lanterns, kelp charms, notes).
// Placed along foot trails and buoy routes to reward exploration and route choice.
// Collected with E near them; count shown in HUD and on chart. Visible in world as
// glowing bobbing items.

export function createDiscoveryState() {
  return {
    collected: new Set(),
    items: [
      {
        id: 0,
        x: 265,
        y: 515,
        name: 'Drifting Lantern',
        type: 'lantern',
        label: 'Lantern',
      },
      {
        id: 1,
        x: 795,
        y: 185,
        name: 'Kelp Charm',
        type: 'charm',
        label: 'Charm',
      },
      {
        id: 2,
        x: 1195,
        y: 545,
        name: 'Warden\'s Note',
        type: 'note',
        label: 'Note',
      },
      {
        id: 3,
        x: 1590,
        y: 445,
        name: 'Harbor Lantern',
        type: 'lantern',
        label: 'Lantern',
      },
      {
        id: 4,
        x: 475,
        y: 895,
        name: 'Reed Lantern',
        type: 'lantern',
        label: 'Lantern',
      },
    ],
  };
}

export function resetDiscovery(discovery) {
  discovery.collected.clear();
}

export function nearestCollectible(discovery, x, y, radius = 62) {
  let best = null;
  let bestD = radius;
  for (const item of discovery.items) {
    if (discovery.collected.has(item.id)) continue;
    const d = Math.hypot(x - item.x, y - item.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

export function tryCollect(discovery, x, y) {
  const item = nearestCollectible(discovery, x, y);
  if (!item) return null;
  discovery.collected.add(item.id);
  return item;
}

export function discoveryFraction(discovery) {
  return `${discovery.collected.size}/${discovery.items.length}`;
}

export function hasAllDiscoveries(discovery) {
  return discovery.collected.size === discovery.items.length;
}

// Simple bob for drawing.
export function getItemBob(item, time) {
  return Math.sin(time * 2.8 + item.id) * 3.5;
}
