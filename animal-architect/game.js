"use strict";

const layout = {
  tail: [77, 48, 36, 67],
  back: [63, 66, 29, 66],
  front: [43, 67, 29, 66],
  body: [54, 48, 54, 83],
  head: [35, 36, 40, 74],
};
const slotLabels = {head: "head", body: "body", front: "front leg", back: "back leg", tail: "tail"};
const groupLabels = {head: "Heads", body: "Bodies", leg: "Legs and feet", tail: "Tails"};
const shortcutAnimals = {head: "tiger", body: "stegosaurus", leg: "barn-owl", tail: "monkey"};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const soundNotes = {
  return: [[380, 520, .09, .085, .07], [760, 920, .15, .07]],
  gallop: Array.from({length: 6}, () => [
    [355, 147, .10, .30, .085, "triangle"],
    [275, 106, .12, .24, .185, "triangle"],
  ]).flat(),
  glide: [[260, 400, .35, .045, .64], [330, 220, .42, .05, .62], [230, 310, .42, .04]],
  egg: [[610, 275, .13, .15, .09, "triangle"], [225, 570, .19, .17, .16, "triangle"], [175, 95, .14, .13]],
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
const layEgg = document.querySelector("#lay-egg");
const effects = document.querySelector("#effects");
const playControls = document.querySelector("#play-controls");
const sceneButton = document.querySelector("#scene");
const sceneOptions = document.querySelector("#scene-options");
const parts = new Map();
const slots = new Map();
const shortcutGroups = [];

let selectedTile = null;
let suggestedTile = null;
let activeDrag = null;
let draggedButton = null;
let audio;
let effectsGain;
let gallopSounds = [];
const activeEffects = new Map();

function setScenePicker(open) {
  sceneButton.setAttribute("aria-expanded", String(open));
  sceneOptions.inert = !open;
  if (!open && sceneOptions.contains(document.activeElement)) sceneButton.focus();
}

for (const [index, scene] of scenes.entries()) {
  const {label} = worlds[scene];
  const option = makeButton(label + " world");
  const icon = makeImage();
  icon.src = sceneIcon(scene);
  option.className = "glass-button";
  option.style.setProperty("--grid-row", index % 3);
  option.style.setProperty("--grid-column", Math.floor(index / 3));
  option.style.setProperty("--short-row", index % 2);
  option.style.setProperty("--short-column", Math.floor(index / 2));
  option.style.setProperty("--reveal-delay", index * 22 + "ms");
  option.disabled = index === 0;
  option.append(icon);
  option.onclick = () => {
    stage.dataset.scene = scene;
    stage.style.setProperty("--scene-image", 'url("' + sceneImage(scene) + '")');
    setScenePicker(false);
    for (const button of sceneOptions.children) button.disabled = button === option;
    resetAnimal(label + " world. Playboard cleared.");
  };
  sceneOptions.append(option);
}

sceneButton.onclick = () => setScenePicker(sceneOptions.inert);
document.addEventListener("pointerdown", event => {
  if (!event.target.closest("#scene-picker")) setScenePicker(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !sceneOptions.inert) setScenePicker(false);
});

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
}

function selectTile(tile) {
  selectedTile?.setAttribute("aria-pressed", "false");
  selectedTile = tile;
  selectedTile?.setAttribute("aria-pressed", "true");
  highlightTargets();
}

function animalIsComplete() {
  return parts.size === slots.size;
}

function drawBoard() {
  reset.disabled = parts.size === 0;
  layEgg.disabled = !animalIsComplete();
  const world = worlds[stage.dataset.scene ?? "jungle"];
  for (const [key, slot] of slots) {
    const animal = parts.get(key);
    slot.button.classList.toggle("empty", !animal);
    slot.button.setAttribute("aria-label", animal ? pieceLabel(animal, slot.label) : "Place " + slot.label);
    const outline = slot.part === "leg" ? world.legOutline ?? world.outline : world.outline;
    const visibleAnimal = animal ?? outline;
    slot.button.dataset.animal = visibleAnimal;
    const src = animalAsset(visibleAnimal, slot.part);
    if (slot.image.getAttribute("src") !== src) slot.image.setAttribute("src", src);
  }
}

function place(key, animal, origin = null) {
  if (board.classList.contains("gallop") || key === origin) {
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
  selectTile(null);
  drawBoard();
  playSound("snap");
  const nextPart = trayKinds[trayKinds.indexOf(part) + 1];
  if (!suggestMatchingPiece() && nextPart) showTrayPart(nextPart);

  announcement.textContent = pieceLabel(animal, label) + " placed";
  if (!animalIsComplete()) return;
  if (wasComplete) {
    if (!reducedMotion.matches) startGallop();
  } else {
    if (!reducedMotion.matches) board.classList.add("celebrate");
    playSound("finish");
    announcement.textContent = "Animal complete!";
  }
}

function startGallop() {
  stopCelebration();
  const bounds = board.getBoundingClientRect();
  board.style.setProperty("--exit-left", -bounds.right + "px");
  board.style.setProperty("--enter-right", stage.clientWidth - bounds.left + "px");
  const glide = worlds[stage.dataset.scene ?? "jungle"].glide;
  board.classList.toggle("glide", Boolean(glide));
  board.classList.add("gallop");
  gallopSounds = playSound(glide ? "glide" : "gallop");
}

board.addEventListener("animationend", event => {
  if (event.target !== board) return;
  if (event.animationName === "dance" && !reducedMotion.matches && animalIsComplete()) {
    startGallop();
  } else if (event.animationName === "gallop-around") {
    stopCelebration();
  }
});

function stopCelebration() {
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
  const shortcutIcon = makeImage();
  shortcutIcon.src = animalAsset(shortcutAnimals[part], part);
  shortcut.append(shortcutIcon);
  shortcut.onclick = () => showTrayPart(part);
  partShortcuts.append(shortcut);
  shortcutGroups.push({group, shortcut});
}

function setSuggestedTile(tile) {
  if (tile === suggestedTile) return;
  suggestedTile?.classList.remove("suggested");
  suggestedTile = tile;
  suggestedTile?.classList.add("suggested");
}

function suggestMatchingPiece(reveal = true) {
  const counts = new Map();
  const missingParts = new Set();
  for (const [key, {part}] of slots) {
    const animal = parts.get(key);
    if (animal) counts.set(animal, (counts.get(animal) ?? 0) + 1);
    else missingParts.add(part);
  }

  const [leader, runnerUp] = [...counts].sort((a, b) => b[1] - a[1]);
  let tile = null;
  if (leader && leader[1] !== runnerUp?.[1]) {
    const [animal] = leader;
    const nextPart = trayKinds.find(part =>
      missingParts.has(part) && animalsForPart(part).includes(animal));
    if (nextPart) {
      const {group} = shortcutGroups[trayKinds.indexOf(nextPart)];
      tile = group.querySelector(`[data-animal="${animal}"]`);
    }
  }
  setSuggestedTile(tile);
  if (tile && reveal) scrollTrayTo(tile, true);
  return Boolean(tile);
}

function scrollTrayTo(element, center = false) {
  const bounds = element.getBoundingClientRect();
  const offset = center ? (tray.clientHeight - bounds.height) / 2 : 0;
  const top = tray.scrollTop + bounds.top - tray.getBoundingClientRect().top - offset;
  tray.scrollTo({top, behavior: reducedMotion.matches ? "instant" : "smooth"});
}

function showTrayPart(part) {
  scrollTrayTo(shortcutGroups[trayKinds.indexOf(part)].group);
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
  if (board.inert || (origin && board.classList.contains("gallop")) || activeDrag || !event.isPrimary || event.button !== 0) return;
  const {pointerId, clientX, clientY, currentTarget: button} = event;
  button.setPointerCapture(pointerId);
  activeDrag = {pointerId, clientX, clientY, button, part, animal, origin, moved: false};
}

stage.addEventListener("pointerdown", event => {
  if (event.isPrimary) draggedButton = null;
  if (board.classList.contains("celebrate") && event.target.closest(".slot, .tile")) {
    stopCelebration();
  }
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
  chest.classList.toggle("return-target", Boolean(activeDrag.origin && nearChest(clientX, clientY)));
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

function containsPoint(element, x, y, padding = 0) {
  const {left, right, top, bottom} = element.getBoundingClientRect();
  return x >= left - padding && x <= right + padding && y >= top - padding && y <= bottom + padding;
}

function nearChest(x, y) {
  const padding = Math.max(24, Math.min(48, stage.clientWidth * .075));
  return containsPoint(chest, x, y, padding);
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
  chest.classList.remove("return-target");
  if (event.type === "pointerup") {
    draggedButton = button;
    const {clientX, clientY} = event;
    if (origin && nearChest(clientX, clientY)) {
      parts.delete(origin);
      selectTile(null);
      stopCelebration();
      drawBoard();
      suggestMatchingPiece(false);
      showTrayPart(part);
      playSound("return");
      announcement.textContent = pieceLabel(animal, slots.get(origin).label) + " returned to the chest";
      return;
    }
    const key = containsPoint(chest, clientX, clientY) ? null : dropTarget(part, clientX, clientY, !origin);
    if (key) {
      place(key, animal, origin);
      return;
    }
  }
  highlightTargets();
}

for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  stage.addEventListener(event, endDrag);
}

function resetAnimal(message) {
  for (const [element, {animation, sounds}] of activeEffects) {
    animation.cancel();
    for (const note of sounds) note.stop();
    element.remove();
  }
  activeEffects.clear();
  parts.clear();
  setSuggestedTile(null);
  activeDrag = null;
  ghost.hidden = true;
  chest.classList.remove("return-target");
  selectTile(null);
  stopCelebration();
  tray.scrollTo({top: 0, behavior: "instant"});
  syncTrayControls();
  drawBoard();
  announcement.textContent = message;
}

function animateEffect(element, frames, timing, sounds = []) {
  effects.append(element);
  const animation = element.animate(frames, timing);
  activeEffects.set(element, {animation, sounds});
  const release = () => {
    if (activeEffects.delete(element)) element.remove();
  };
  animation.addEventListener("finish", release, {once: true});
  animation.addEventListener("cancel", release, {once: true});
}

reset.onclick = () => {
  const returns = [];
  const stageBounds = stage.getBoundingClientRect();
  if (!reducedMotion.matches) {
    for (const [key, animal] of parts) {
      const {image, part} = slots.get(key);
      const {left, top, width, height} = image.getBoundingClientRect();
      const piece = makeImage();
      piece.src = animalAsset(animal, part);
      piece.className = "returning-piece";
      Object.assign(piece.style, {
        left: left - stageBounds.left + "px", top: top - stageBounds.top + "px",
        width: width + "px", height: height + "px",
      });
      returns.push({piece, x: left + width / 2, y: top + height / 2});
    }
  }
  resetAnimal("Playboard cleared");

  const target = tray.getBoundingClientRect();
  for (const [index, {piece, x, y}] of returns.entries()) {
    const dx = target.left + target.width * .42 - x;
    const dy = target.top + Math.min(45, target.height / 2) - y;
    animateEffect(piece, [
      {transform: "scale(1)", opacity: 1},
      {transform: `translate(${dx}px, ${dy}px) scale(.14)`, opacity: 0},
    ], {duration: 480, delay: index * 42, easing: "cubic-bezier(.32, .05, .7, .85)", fill: "backwards"});
  }
};

layEgg.onclick = () => {
  if (layEgg.disabled) return;
  const stageBounds = stage.getBoundingClientRect();
  const boardBounds = board.getBoundingClientRect();
  const left = boardBounds.left - stageBounds.left + boardBounds.width * .7;
  const top = boardBounds.top - stageBounds.top + boardBounds.height * .55;
  const egg = document.createElement("span");
  egg.className = "laid-egg";
  egg.style.left = left + "px";
  egg.style.top = top + "px";

  const duration = 740;
  const reduced = reducedMotion.matches;
  const impact = reduced ? 0 : .35;
  const fall = stageBounds.height - top + 80;
  const direction = Math.random() < .5 ? -1 : 1;
  const span = Math.max(0, direction < 0 ? left : stageBounds.width - left);
  const drift = direction * span * (.68 + Math.random() * .22);
  const spin = Math.round(Math.max(-75, Math.min(75, drift * .45)));
  const frames = reduced ? [
    {opacity: 1},
    {opacity: 1, offset: .75},
    {opacity: 0},
  ] : [
    {transform: "rotate(-10deg) scale(.85)", opacity: 0},
    {transform: `translate(${drift * .23}px, 10px) rotate(0deg)`, opacity: 1, offset: .14, easing: "ease-in"},
    {transform: `translate(${drift}px, ${fall}px) rotate(${spin}deg)`, opacity: 1},
  ];
  animateEffect(egg, frames, {duration}, playSound("egg", duration * impact / 1000));
  announcement.textContent = "Your animal laid an egg!";
};

function prepareAudio() {
  if (muted || !window.AudioContext) return null;
  try {
    if (!audio) {
      audio = new AudioContext();
      effectsGain = audio.createGain();
      effectsGain.connect(audio.destination);
    }
    if (audio.state === "suspended" || audio.state === "interrupted") {
      void audio.resume().catch(() => {});
    }
    return audio;
  } catch {
    return null;
  }
}

function soundNote(context, from, to, duration, volume, start, type = "sine") {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + .019);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(effectsGain);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(start + duration);
  return oscillator;
}

function playSound(kind, delay = 0) {
  const context = prepareAudio();
  if (!context) return [];
  let start = context.currentTime + delay;
  return soundNotes[kind].map(([from, to, duration, peak = .14, interval = duration + .035, type]) => {
    const note = soundNote(context, from, to, duration, peak, start, type);
    start += interval;
    return note;
  });
}

const music = document.querySelector("#game-music");
const mute = document.querySelector("#mute");
const audioIcons = {on: "assets/audio-on.svg", off: "assets/audio-off.svg"};

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    try { sessionStorage.setItem(key, value); } catch {}
  }
}

let muted = readPreference("animal-architect-muted") === "true";

function startMusic() {
  if (muted || !music.paused) return;
  // Use the trusted gesture when Safari or another browser blocks autoplay.
  music.play().catch(() => {});
}

function updateMute() {
  mute.setAttribute("aria-pressed", String(muted));
  mute.title = muted ? "Unmute audio" : "Mute audio";
  mute.querySelector("img").src = muted ? audioIcons.off : audioIcons.on;
  if (effectsGain) effectsGain.gain.value = muted ? 0 : 1;
  if (muted) {
    music.pause();
  }
}

mute.onclick = () => {
  muted = !muted;
  savePreference("animal-architect-muted", String(muted));
  updateMute();
  if (!muted) startMusic();
};

stage.addEventListener("click", event => {
  if (!mute.contains(event.target)) startMusic();
}, true);
updateMute();

const welcome = document.querySelector("#welcome");
const welcomeAnimal = document.querySelector("#welcome-animal");
const example = {head: "tiger", body: "stegosaurus", front: "tiger", back: "tiger", tail: "peacock"};
for (const [key, [x, y, width, height]] of Object.entries(layout)) {
  const image = makeImage();
  image.src = animalAsset(example[key], partForSlot(key));
  Object.assign(image.style, {left: x + "%", top: y + "%", width: width + "%", height: height + "%"});
  welcomeAnimal.append(image);
}

const tutorial = document.querySelector("#tutorial");
const tip = document.querySelector("#tutorial-tip");
const demo = document.querySelector("#tutorial-demo");
const nextTip = document.querySelector("#next-tip");
const spotlight = document.querySelector("#tutorial-spotlight");
const tips = [
  {name: "drag", target: board, text: "Drag a piece from the chest onto the animal outline."},
  {name: "shortcuts", target: partShortcuts, text: "Tap a head, body, tail or leg icon to jump to those pieces."},
  {name: "scroll", target: trayScroll, text: "Slide the gold handle up or down to browse the chest."},
  {name: "mute", target: mute, text: "Tap the speaker to turn music and sounds off or back on."},
  {name: "scene", target: sceneButton, text: "Tap the globe to choose a new world for your animal."},
  {name: "egg", target: layEgg, text: "Finish your animal, then tap the egg to make it lay one!"},
  {name: "reset", target: reset, text: "Tap the trash can to return all the pieces to the chest."},
];
let tipIndex = 0;
const tutorialKey = "animal-architect-tutorial-seen";
const tutorialStepKey = "animal-architect-tutorial-step";
const previewTutorial = new URLSearchParams(location.search).get("tutorial") === "preview";

function updateSpotlight() {
  if (tutorial.hidden) return;
  const {name, target} = tips[tipIndex];
  const bounds = target.getBoundingClientRect();
  const stageBounds = stage.getBoundingClientRect();
  const padding = 5;
  const insetX = name === "drag" ? bounds.width * .15 : 0;
  const insetY = name === "drag" ? bounds.height * .18 : 0;
  Object.assign(spotlight.style, {
    left: bounds.left - stageBounds.left + insetX - padding + "px",
    top: bounds.top - stageBounds.top + insetY - padding + "px",
    width: bounds.width - 2 * insetX + 2 * padding + "px",
    height: bounds.height - 2 * insetY + 2 * padding + "px",
  });
}

window.addEventListener("resize", updateSpotlight);

function showTip() {
  const {name, text} = tips[tipIndex];
  stage.dataset.tip = name;
  demo.replaceChildren();
  if (name === "drag") {
    const outline = makeImage();
    const piece = makeImage();
    outline.src = piece.src = animalAsset("tiger", "head");
    demo.append(outline, piece);
  } else if (name === "shortcuts") {
    for (const part of trayKinds) {
      const icon = makeImage();
      icon.src = animalAsset(shortcutAnimals[part], part);
      demo.append(icon);
    }
  } else if (name === "scene") {
    demo.append(sceneButton.querySelector("svg").cloneNode(true));
  } else {
    const icon = makeImage();
    const tipIcons = {reset: "assets/trash.svg", scroll: "assets/chest-clasp.png", mute: audioIcons.on, egg: "assets/egg.svg"};
    icon.src = tipIcons[name];
    demo.append(icon);
  }
  tip.textContent = text;
  updateSpotlight();
  nextTip.textContent = tipIndex === tips.length - 1 ? "Let's play!" : "Next";
}

function setTutorialActive(active) {
  tutorial.hidden = spotlight.hidden = !active;
  board.inert = chest.inert = playControls.inert = active;
}

nextTip.onclick = () => {
  if (++tipIndex === tips.length) {
    if (!previewTutorial) savePreference(tutorialKey, "seen");
    setTutorialActive(false);
    delete stage.dataset.tip;
    tray.querySelector(".tile").focus({preventScroll: true});
  } else {
    if (!previewTutorial) savePreference(tutorialStepKey, String(tipIndex));
    showTip();
  }
};

function showTutorial() {
  if (!previewTutorial) {
    const alreadySeen = [tutorialKey, "animal-architect-tutorial", "animal-architect-tutorial-v2"]
      .some(key => readPreference(key) === "seen");
    if (alreadySeen) return;
    const savedStep = Number(readPreference(tutorialStepKey));
    if (Number.isInteger(savedStep) && savedStep >= 0 && savedStep < tips.length) tipIndex = savedStep;
  }
  setTutorialActive(true);
  showTip();
  nextTip.focus({preventScroll: true});
}

welcome.addEventListener("cancel", event => event.preventDefault());
document.querySelector("#start").onclick = () => {
  startMusic();
  prepareAudio();
  welcome.close();
  showTutorial();
};
welcome.showModal();

drawBoard();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
