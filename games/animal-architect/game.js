"use strict";

const layout = {
  tail: [73, 48, 36, 67],
  back: [63, 66, 29, 66],
  front: [43, 67, 29, 66],
  body: [54, 48, 54, 83],
  head: [35, 36, 40, 74],
};
const slotLabels = {head: "head", body: "body", front: "front leg", back: "back leg", tail: "tail"};
const groupLabels = {head: "Heads", body: "Bodies", leg: "Legs and feet", tail: "Tails"};
const soundNotes = {
  lift: [[480, 720, .09]],
  snap: [[680, 340, .1]],
  finish: [
    [523.25, 523.25, .28, .035, .085],
    [659.25, 659.25, .30, .032, .085],
    [783.99, 783.99, .36, .028, .085],
    [1046.5, 1046.5, .44, .018],
  ],
};

const stage = document.querySelector("#stage");
const board = document.querySelector("#board");
const chest = document.querySelector("#chest");
const tray = document.querySelector("#tray");
const partShortcuts = document.querySelector("#part-shortcuts");
const trayScroll = document.querySelector("#tray-scroll");
const ghost = document.querySelector("#drag");
const announcement = document.querySelector("#announcement");
const reset = document.querySelector("#reset");
const sceneButton = document.querySelector("#scene");
const sceneButtonIcon = document.querySelector("#scene-icon");
const parts = new Map();
const slots = new Map();
const shortcutGroups = [];

let selectedTile = null;
let activeDrag = null;
let draggedButton = null;
let audio;
let sceneIndex = 0;

sceneButton.onclick = () => {
  sceneIndex = (sceneIndex + 1) % scenes.length;
  const scene = scenes[sceneIndex];
  const next = scenes[(sceneIndex + 1) % scenes.length];
  const label = "Show " + next + " background";
  stage.style.setProperty("--scene-image", 'url("' + sceneImage(scene) + '")');
  sceneButtonIcon.src = sceneIcon(next);
  sceneButton.title = label;
  sceneButton.setAttribute("aria-label", label);
  announcement.textContent = scene.charAt(0).toUpperCase() + scene.slice(1) + " background";
};

function partForSlot(slot) {
  return slot === "front" || slot === "back" ? "leg" : slot;
}

function pieceLabel(animal, part) {
  return animal.replaceAll("-", " ") + " " + part;
}

function makeImage() {
  const image = new Image();
  image.alt = "";
  image.draggable = false;
  return image;
}

function makeButton(label) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.title = label.charAt(0).toUpperCase() + label.slice(1);
  return button;
}

function highlightTargets() {
  const target = activeDrag?.moved ? activeDrag.part : selectedTile?.dataset.part;
  for (const slot of slots.values()) {
    slot.button.classList.toggle("target", slot.part === target);
  }
  chest.classList.toggle("return-target", Boolean(activeDrag?.moved && activeDrag.origin));
}

function selectTile(tile) {
  selectedTile?.setAttribute("aria-pressed", "false");
  selectedTile = tile;
  selectedTile?.setAttribute("aria-pressed", "true");
  highlightTargets();
}

function drawBoard() {
  reset.disabled = parts.size === 0;
  for (const [key, slot] of slots) {
    const animal = parts.get(key);
    slot.button.classList.toggle("empty", !animal);
    slot.button.setAttribute("aria-label", animal ? pieceLabel(animal, slot.label) : "Place " + slot.label);
    const src = animalAsset(animal ?? "monkey", slot.part);
    if (slot.image.getAttribute("src") !== src) slot.image.setAttribute("src", src);
  }
}

function place(key, animal) {
  const wasComplete = parts.size === slots.size;
  const {label} = slots.get(key);
  parts.set(key, animal);
  selectTile(null);
  drawBoard();
  playSound("snap");
  if (!wasComplete && parts.size === slots.size) {
    board.classList.add("celebrate");
    playSound("finish");
    announcement.textContent = "Animal complete!";
  } else {
    announcement.textContent = pieceLabel(animal, label) + " placed";
  }
}

for (const [key, [x, y, width, height]] of Object.entries(layout)) {
  const part = partForSlot(key);
  const label = slotLabels[key];
  const button = makeButton(label);
  const image = makeImage();
  button.className = "slot " + key;
  Object.assign(button.style, {
    left: x + "%", top: y + "%", width: width + "%", height: height + "%", zIndex: slots.size,
  });
  button.append(image);
  button.onclick = () => {
    if (selectedTile?.dataset.part === part) place(key, selectedTile.dataset.animal);
  };
  button.addEventListener("pointerdown", event => {
    const animal = parts.get(key);
    if (animal) beginDrag(event, part, animal, key);
  });
  slots.set(key, {button, image, part, label});
  board.append(button);
}

for (const part of trayKinds) {
  const group = document.createElement("div");
  group.className = "part-group";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", groupLabels[part]);
  for (const animal of animalsForPart(part)) {
    const tile = makeButton(pieceLabel(animal, part));
    const image = makeImage();
    image.loading = "lazy";
    image.src = animalAsset(animal, part);
    tile.className = "tile";
    tile.dataset.animal = animal;
    tile.dataset.part = part;
    tile.setAttribute("aria-pressed", "false");
    tile.append(image);
    tile.onclick = () => selectTile(selectedTile === tile ? null : tile);
    tile.addEventListener("pointerdown", event => beginDrag(event, part, animal));
    group.append(tile);
  }
  tray.append(group);
  const shortcut = makeButton("Jump to " + groupLabels[part].toLowerCase());
  shortcut.setAttribute("aria-controls", "tray");
  shortcut.style.setProperty("--part-icon", 'url("' + animalAsset("monkey", part) + '")');
  shortcut.onclick = () => {
    tray.scrollTop += group.getBoundingClientRect().top - tray.getBoundingClientRect().top;
  };
  partShortcuts.append(shortcut);
  shortcutGroups.push({group, shortcut});
}

function scrollRange() {
  return Math.max(0, tray.scrollHeight - tray.clientHeight);
}

trayScroll.addEventListener("input", () => {
  tray.scrollTop = trayScroll.valueAsNumber / 100 * scrollRange();
});
function syncTrayControls() {
  const range = scrollRange();
  trayScroll.valueAsNumber = range > 0 ? 100 * tray.scrollTop / range : 0;
  const trayTop = tray.getBoundingClientRect().top;
  let current = shortcutGroups[0];
  if (tray.scrollTop > 0) {
    for (const entry of shortcutGroups) {
      const groupStart = tray.scrollTop + entry.group.getBoundingClientRect().top - trayTop;
      if (Math.min(groupStart, range) > tray.scrollTop + 1) break;
      current = entry;
    }
  }
  for (const entry of shortcutGroups) entry.shortcut.disabled = entry === current;
}

tray.addEventListener("scroll", syncTrayControls, {passive: true});
window.addEventListener("resize", syncTrayControls);
syncTrayControls();

const ghostImage = makeImage();
ghost.append(ghostImage);

function beginDrag(event, part, animal, origin = null) {
  if (activeDrag || !event.isPrimary || event.button !== 0) return;
  const {pointerId, clientX, clientY, currentTarget: button} = event;
  button.setPointerCapture(pointerId);
  activeDrag = {pointerId, clientX, clientY, button, part, animal, origin, moved: false};
}

stage.addEventListener("pointerdown", event => {
  if (event.isPrimary) draggedButton = null;
  prepareAudio();
}, {capture: true, passive: true});

stage.addEventListener("pointermove", event => {
  if (event.pointerId !== activeDrag?.pointerId) return;
  const {clientX, clientY} = event;
  if (!activeDrag.moved) {
    const dx = clientX - activeDrag.clientX;
    const dy = clientY - activeDrag.clientY;
    if (Math.hypot(dx, dy) < 8) return;
    activeDrag.moved = true;
    ghostImage.src = animalAsset(activeDrag.animal, activeDrag.part);
    highlightTargets();
    if (audio?.state === "running") playSound("lift");
  }
  ghost.style.left = clientX + "px";
  ghost.style.top = clientY + "px";
  ghost.hidden = false;
});

// Pointer capture retargets the click after a drag to its source button.
stage.addEventListener("click", event => {
  if (event.detail === 0 || !draggedButton?.contains(event.target)) return;
  draggedButton = null;
  event.stopPropagation();
}, true);

function containsPoint(element, x, y) {
  const {left, right, top, bottom} = element.getBoundingClientRect();
  return x >= left && x <= right && y >= top && y <= bottom;
}

function dropTarget(part, x, y, preferEmpty) {
  if (!containsPoint(stage, x, y)) return null;
  const compatible = [...slots].filter(([, slot]) => slot.part === part);
  const empty = preferEmpty ? compatible.filter(([key]) => !parts.has(key)) : [];
  let nearest = null;
  let bestDistance = Infinity;
  for (const [key, slot] of empty.length ? empty : compatible) {
    const box = slot.button.getBoundingClientRect();
    const dx = x - box.left - box.width / 2;
    const dy = y - box.top - box.height / 2;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      nearest = key;
      bestDistance = distance;
    }
  }
  return nearest;
}

function endDrag(event) {
  if (event.pointerId !== activeDrag?.pointerId) return;
  const {part, animal, button, moved, origin} = activeDrag;
  activeDrag = null;
  if (!moved) return;
  ghost.hidden = true;
  if (event.type === "pointerup") {
    draggedButton = button;
    const overChest = chest.contains(document.elementFromPoint(event.clientX, event.clientY));
    if (origin && overChest) {
      parts.delete(origin);
      selectTile(null);
      board.classList.remove("celebrate");
      drawBoard();
      playSound("snap");
      announcement.textContent = pieceLabel(animal, slots.get(origin).label) + " returned to the chest";
      return;
    }
    const key = overChest ? null : dropTarget(part, event.clientX, event.clientY, !origin);
    if (key) {
      place(key, animal);
      return;
    }
  }
  highlightTargets();
}

for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  stage.addEventListener(event, endDrag);
}

reset.onclick = () => {
  parts.clear();
  selectTile(null);
  board.classList.remove("celebrate");
  announcement.textContent = "Playboard cleared";
  drawBoard();
};

function prepareAudio() {
  if (!window.AudioContext) return null;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    return audio;
  } catch {
    return null;
  }
}

function playSound(kind) {
  const context = prepareAudio();
  if (!context) return;
  try {
    let start = context.currentTime;
    for (const [from, to, duration, peak = .14, interval = duration + .035] of soundNotes[kind]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + .025);
      gain.gain.exponentialRampToValueAtTime(.001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration);
      start += interval;
    }
  } catch { /* Audio can be unavailable while the page is suspended. */ }
}

drawBoard();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
