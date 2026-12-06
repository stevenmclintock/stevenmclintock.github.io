"use strict";

const layout = {
  tail: [77, 48, 36, 67],
  back: [63, 66, 29, 66],
  front: [43, 67, 29, 66],
  body: [54, 48, 54, 83],
  head: [35, 36, 40, 74],
};
const slotLabels = {head: "head", body: "body", front: "front leg", back: "back leg", tail: "tail"};

const board = document.querySelector("#board");

const reset = document.querySelector("#reset");
const layEgg = document.querySelector("#lay-egg");

const parts = new Map();
const slots = new Map();
const outlineLayer = document.createElement("div");
outlineLayer.id = "animal-outline";
outlineLayer.setAttribute("aria-hidden", "true");
board.append(outlineLayer);

let gallopSounds = [];
let celebrationTimer;
let travelAnimation;

function partForSlot(slot) {
  return slot === "front" || slot === "back" ? "leg" : slot;
}

function highlightTargets() {
  const target = activeDrag?.moved ? activeDrag.part :
    tray.contains(highlightedTile) ? highlightedTile.dataset.part : null;
  for (const [key, slot] of slots) {
    const matches = slot.part === target &&
      (!tutorialActive() || key === nextTutorialSlot());
    slot.button.classList.toggle("target", matches);
    slot.outlineSlot.classList.toggle("target", matches);
  }
}

function placeTrayPiece(part, animal) {
  const candidates = part === "leg" ? ["front", "back"] : [part];
  const key = candidates.find(slot => !parts.has(slot)) ??
    candidates.find(slot => parts.get(slot) !== animal);
  if (key) place(key, animal);
}

function animalIsComplete() {
  return parts.size === slots.size;
}

function matchingWorldAnimal(scene) {
  const animals = worldAnimals(scene);
  const counts = new Map();
  for (const animal of parts.values()) {
    if (animals.includes(animal)) counts.set(animal, (counts.get(animal) ?? 0) + 1);
  }
  const [leader, runnerUp] = [...counts].sort((a, b) => b[1] - a[1]);
  return leader && leader[1] !== runnerUp?.[1] ? leader[0] : animals[0];
}

function drawBoard() {
  updateTutorialControls();
  const scene = stage.dataset.scene ?? "jungle";
  const world = worlds[scene];
  const matchingAnimal = (world.matchCollectionOutline || world.fittedOutline) && matchingWorldAnimal(scene);
  const outlineAnimal = matchingAnimal && (world.matchCollectionOutline || matchingAnimal === world.fittedOutline)
    ? matchingAnimal : world.outline;
  for (const [key, {button, image, outlineSlot, outlineImage, part, label}] of slots) {
    const animal = parts.get(key);
    const occupied = Boolean(animal);
    const visibleAnimal = animal ?? outlineAnimal;
    const visibleImage = occupied ? image : outlineImage;
    const src = animalAsset(visibleAnimal, part);

    button.setAttribute("aria-label", occupied ? pieceLabel(animal, label) : "Place " + label);
    image.hidden = !occupied;
    outlineSlot.hidden = occupied;
    button.dataset.animal = visibleAnimal;
    outlineSlot.dataset.animal = outlineAnimal;
    if (visibleImage.getAttribute("src") !== src) visibleImage.setAttribute("src", src);
  }
}

function place(key, animal, origin = null) {
  if (!animalNames.includes(animal) || !tutorialAllowsPlacement(key, animal, origin) ||
      board.classList.contains("gallop") || key === origin) {
    highlightTargets();
    return;
  }
  const wasComplete = animalIsComplete();
  const {part, label} = slots.get(key);
  if (origin) {
    const replaced = parts.get(key);
    if (replaced) parts.set(origin, replaced);
    else parts.delete(origin);
  }
  parts.set(key, animal);
  setHighlightedTile(null);
  drawBoard();
  playSound("snap");
  if (!tutorialPiecePlaced()) {
    const missingParts = new Set();
    for (const [slot, entry] of slots) {
      if (!parts.has(slot)) missingParts.add(entry.part);
    }
    const nextPart = trayKinds.find(kind => missingParts.has(kind)) ??
      trayKinds[trayKinds.indexOf(part) + 1];
    if (nextPart) suggestAnimalPiece(nextPart, animal);
  }

  announcement.textContent = pieceLabel(animal, label) + " placed";
  if (!animalIsComplete()) return;
  if (wasComplete) {
    if (!reducedMotion.matches) startGallop();
  } else {
    if (!reducedMotion.matches) {
      board.classList.add("celebrate");
      // Start the run even if the browser skips the dance's animationend event.
      celebrationTimer = setTimeout(finishDance, 2100);
    }
    if (!tutorialActive()) playSound("finish");
    announcement.textContent = "Animal complete!";
  }
}

function startGallop() {
  stopCelebration();
  const bounds = board.getBoundingClientRect();
  const stageBounds = stage.getBoundingClientRect();
  const exitLeft = stageBounds.left - bounds.right;
  const enterRight = stageBounds.right - bounds.left;
  const glide = Boolean(worlds[stage.dataset.scene ?? "jungle"].glide);
  const rise = glide ? Math.max(23, Math.min(75, stageBounds.height * .09)) : 0;
  board.classList.toggle("glide", glide);
  board.classList.add("gallop");
  travelAnimation = board.animate([
    {transform: "translate(0, 0)", opacity: 1},
    {transform: `translate(${exitLeft}px, ${-rise}px)`, opacity: 1, offset: .49},
    {transform: `translate(${exitLeft}px, ${-rise}px)`, opacity: 0, offset: .495},
    {transform: `translate(${enterRight}px, ${rise}px)`, opacity: 0, offset: .505},
    {transform: `translate(${enterRight}px, ${rise}px)`, opacity: 1, offset: .51},
    {transform: "translate(0, 0)", opacity: 1},
  ], {duration: glide ? 2350 : 1650});
  travelAnimation.addEventListener("finish", stopCelebration, {once: true});
  gallopSounds = playSound(glide ? "glide" : "gallop");
}

function finishDance() {
  if (board.classList.contains("celebrate") && !reducedMotion.matches && animalIsComplete()) startGallop();
}

board.addEventListener("animationend", event => {
  if (event.target === board && event.animationName === "dance") finishDance();
});

function stopCelebration() {
  clearTimeout(celebrationTimer);
  if (travelAnimation) {
    travelAnimation.removeEventListener("finish", stopCelebration);
    travelAnimation.cancel();
    travelAnimation = null;
  }
  board.classList.remove("celebrate", "gallop", "glide");
  for (const note of gallopSounds) note.stop();
  gallopSounds = [];
}

reducedMotion.addEventListener("change", stopCelebration);

for (const [key, [x, y, width, height]] of Object.entries(layout)) {
  const part = partForSlot(key);
  const label = slotLabels[key];
  const button = makeButton(label);
  const image = makeImage();
  const outlineSlot = document.createElement("span");
  const outlineImage = makeImage();
  button.className = "slot " + key;
  outlineSlot.className = "slot outline-slot " + key;
  for (const slot of [button, outlineSlot]) {
    slot.style.setProperty("--slot-x", x + "%");
    slot.style.setProperty("--slot-y", y + "%");
    slot.style.setProperty("--slot-width", width + "%");
    slot.style.setProperty("--slot-height", height + "%");
  }
  button.style.zIndex = slots.size;
  button.append(image);
  outlineSlot.append(outlineImage);
  outlineLayer.append(outlineSlot);
  button.addEventListener("pointerdown", event => {
    const animal = parts.get(key);
    if (animal) beginDrag(event, part, animal, key);
  });
  slots.set(key, {button, image, outlineSlot, outlineImage, part, label});
  board.append(button);
}
