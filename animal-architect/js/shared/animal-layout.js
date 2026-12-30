"use strict";

// Layout v1. Insertion order is the painting order, back to front.
const layout = {
  tail: [77, 48, 36, 67],
  back: [63, 66, 29, 66],
  front: [43, 67, 29, 66],
  body: [54, 48, 54, 83],
  head: [35, 36, 40, 74],
};

function partForSlot(slot) {
  return slot === "front" || slot === "back" ? "leg" : slot;
}

function matchingWorldAnimal(scene, parts) {
  const animals = worldAnimals(scene);
  const counts = new Map();
  for (const animal of parts.values()) {
    if (animals.includes(animal)) counts.set(animal, (counts.get(animal) ?? 0) + 1);
  }
  const [leader, runnerUp] = [...counts].sort((a, b) => b[1] - a[1]);
  return leader && leader[1] !== runnerUp?.[1] ? leader[0] : animals[0];
}

function animalOutline(scene, parts) {
  const world = worlds[scene];
  const matchingAnimal = (world.matchCollectionOutline || world.fittedOutline) && matchingWorldAnimal(scene, parts);
  return matchingAnimal && (world.matchCollectionOutline || matchingAnimal === world.fittedOutline)
    ? matchingAnimal : world.outline;
}

function setSlotBounds(slot, [x, y, width, height]) {
  slot.style.setProperty("--slot-x", x + "%");
  slot.style.setProperty("--slot-y", y + "%");
  slot.style.setProperty("--slot-width", width + "%");
  slot.style.setProperty("--slot-height", height + "%");
}
