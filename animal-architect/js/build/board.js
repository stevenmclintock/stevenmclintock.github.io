"use strict";

const slotLabels = {head: "head", body: "body", front: "front leg", back: "back leg", tail: "tail"};

const board = document.querySelector("#board");

const reset = document.querySelector("#reset");
const layEgg = document.querySelector("#lay-egg");
const addAnimal = document.querySelector("#add-animal");
const savePreview = new URLSearchParams(location.search).get("save") === "preview";
document.querySelector("#play-preview").hidden = !savePreview;

const parts = new Map();
const slots = new Map();
const outlineLayer = document.createElement("div");
outlineLayer.id = "animal-outline";
outlineLayer.setAttribute("aria-hidden", "true");
board.append(outlineLayer);

let gallopSounds = [];
let celebrationTimer;
let travelAnimation;

function highlightTargets() {
  const target = activeDrag?.moved ? activeDrag.part :
    tray.contains(highlightedTile) ? highlightedTile.dataset.part : null;
  for (const [key, slot] of slots) {
    const matches = slot.part === target;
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

async function saveCompletedAnimal(store = savedAnimals) {
  if (!animalIsComplete()) throw new TypeError("Incomplete animal");
  return store.save({
    world: stage.dataset.scene ?? "jungle",
    pieces: Object.keys(layout).map(slot => ({slot, animal: parts.get(slot)})),
  });
}

let savingAnimal = false;
let savedParts = null;
let confirmationTimer;
addAnimal.addEventListener("click", async () => {
  if (!savePreview || savingAnimal || savedParts || !animalIsComplete()) return;
  savingAnimal = true;
  savedParts = new Map(parts);
  try {
    await saveCompletedAnimal();
  } catch (error) {
    savedParts = null;
    console.warn("Could not save the completed animal", error);
    return;
  } finally {
    savingAnimal = false;
  }
  if (savedParts) {
    addAnimal.classList.add("saved");
    confirmationTimer = setTimeout(() => {
      addAnimal.classList.remove("saved");
      addAnimal.disabled = true;
    }, 1200);
  }
  playSound("saved");
});

function drawBoard() {
  // A redraw or world switch alone doesn't change the animal being saved.
  if (savedParts && [...savedParts].some(([slot, animal]) => parts.get(slot) !== animal)) {
    savedParts = null;
    clearTimeout(confirmationTimer);
    addAnimal.classList.remove("saved");
    addAnimal.disabled = false;
  }
  layEgg.disabled = !animalIsComplete();
  addAnimal.hidden = layEgg.disabled;
  reset.disabled = parts.size === 0;
  const scene = stage.dataset.scene ?? "jungle";
  const outlineAnimal = animalOutline(scene, parts);
  for (const [key, {button, image, outlineSlot, outlineImage, part, label}] of slots) {
    const animal = parts.get(key);
    const occupied = Boolean(animal);
    const outlineSrc = animalAsset(outlineAnimal, part);

    button.setAttribute("aria-label", occupied ? pieceLabel(animal, label) : "Place " + label);
    image.hidden = !occupied;
    outlineSlot.hidden = occupied && !(activeDrag?.moved && activeDrag.origin === key);
    button.dataset.animal = animal ?? outlineAnimal;
    outlineSlot.dataset.animal = outlineAnimal;
    // Keep the world silhouette ready even while a placed piece covers this slot.
    if (outlineImage.getAttribute("src") !== outlineSrc) outlineImage.setAttribute("src", outlineSrc);
    if (occupied) {
      const src = animalAsset(animal, part);
      if (image.getAttribute("src") !== src) image.setAttribute("src", src);
    }
  }
}

function place(key, animal, origin = null) {
  if (!animalNames.includes(animal) || !slots.has(key) || board.inert ||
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
  assistancePiecePlaced(animal);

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
    playSound("finish");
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
  slots.set(key, {button, image, outlineSlot, outlineImage, part, label});
  board.append(button);
}
