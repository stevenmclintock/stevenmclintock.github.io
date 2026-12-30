"use strict";

function placedPieceAt(x, y) {
  let nearest = Infinity;
  let selected = null;
  // Slots are inserted in paint order. Keep the upper piece on equal hits.
  for (const [key, slot] of [...slots].reverse()) {
    const animal = parts.get(key);
    if (!animal) continue;
    const distance = placedPieceDistance(slot, animal, x, y);
    if (distance < nearest) {
      if (distance === 0) return key;
      nearest = distance;
      selected = key;
    }
  }
  return selected;
}
