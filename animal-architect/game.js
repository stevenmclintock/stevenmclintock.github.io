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
const laidEgg = document.querySelector("#laid-egg");
const sceneButton = document.querySelector("#scene");
const sceneOptions = document.querySelector("#scene-options");
const parts = new Map();
const slots = new Map();
const shortcutGroups = [];

let selectedTile = null;
let activeDrag = null;
let draggedButton = null;
let audio;
let effectsGain;
let gallopSounds = [];
let eggDrop;
let eggSounds = [];

function setScenePicker(open) {
  sceneButton.setAttribute("aria-expanded", String(open));
  sceneOptions.inert = !open;
  if (!open && sceneOptions.contains(document.activeElement)) sceneButton.focus();
}

const worldOutlines = {jungle: "monkey", ocean: "clownfish", clouds: "macaw", arctic: "polar-bear", farm: "cow"};
const worldLabels = {jungle: "Jungle", ocean: "Ocean", clouds: "Sky", arctic: "Arctic", farm: "Farmyard"};
for (const [index, scene] of scenes.entries()) {
  const option = makeButton(worldLabels[scene] + " world");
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
    resetAnimal(worldLabels[scene] + " world. Playboard cleared.");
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
  if (layEgg.disabled) stopEggDrop();
  const world = stage.dataset.scene ?? "jungle";
  for (const [key, slot] of slots) {
    const animal = parts.get(key);
    slot.button.classList.toggle("empty", !animal);
    slot.button.setAttribute("aria-label", animal ? pieceLabel(animal, slot.label) : "Place " + slot.label);
    const outline = world === "ocean" && slot.part === "leg" ? "shark" : worldOutlines[world];
    const visibleAnimal = animal ?? outline;
    slot.button.dataset.animal = visibleAnimal;
    const src = animalAsset(visibleAnimal, slot.part);
    if (slot.image.getAttribute("src") !== src) slot.image.setAttribute("src", src);
  }
}

function place(key, animal, origin = null) {
  if (key === origin) {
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
  if (nextPart && (part !== "leg" || (parts.has("front") && parts.has("back")))) {
    showTrayPart(nextPart);
  }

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
  board.classList.add("gallop");
  gallopSounds = playSound("gallop");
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
  board.classList.remove("celebrate", "gallop");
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

function showTrayPart(part) {
  const {group} = shortcutGroups[trayKinds.indexOf(part)];
  const top = tray.scrollTop + group.getBoundingClientRect().top - tray.getBoundingClientRect().top;
  tray.scrollTo({top, behavior: reducedMotion.matches ? "instant" : "smooth"});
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
  if (event.target.closest(".slot, .tile")) stopCelebration();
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
  return containsPoint(chest, x, y, 24);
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
    const overChest = chest.contains(document.elementFromPoint(event.clientX, event.clientY));
    if (origin && overChest) {
      parts.delete(origin);
      selectTile(null);
      stopCelebration();
      drawBoard();
      showTrayPart(part);
      playSound("return");
      announcement.textContent = pieceLabel(animal, slots.get(origin).label) + " returned to the chest";
      return;
    }
    const key = overChest ? null : dropTarget(part, event.clientX, event.clientY, !origin);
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
  parts.clear();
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

reset.onclick = () => resetAnimal("Playboard cleared");

function stopEggDrop() {
  eggDrop?.cancel();
  eggDrop = null;
  for (const note of eggSounds) note.stop();
  eggSounds = [];
}

layEgg.onclick = () => {
  if (layEgg.disabled) return;
  stopCelebration();
  stopEggDrop();
  const duration = 820;
  const impact = reducedMotion.matches ? 0 : .37;
  const landed = "translate(8px, var(--egg-fall)) rotate(16deg)";
  const frames = reducedMotion.matches ? [
    {transform: landed, opacity: 1},
    {transform: landed, opacity: 1, offset: .75},
    {transform: landed, opacity: 0},
  ] : [
    {transform: "translate(0, 0) rotate(-12deg) scale(.55)", opacity: 0, easing: "ease-in"},
    {transform: landed, opacity: 1, offset: impact, easing: "ease-out"},
    {transform: "translate(10px, calc(var(--egg-fall) - 7px)) rotate(21deg)", opacity: 1, offset: .53},
    {transform: landed, opacity: 1, offset: .72},
    {transform: landed, opacity: 1, offset: .82},
    {transform: landed, opacity: 0},
  ];
  eggDrop = laidEgg.animate(frames, duration);
  eggSounds = playSound("egg", duration * impact / 1000);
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
const tips = [
  "Drag a piece from the chest onto the animal outline.",
  "Tap a head, body, leg or tail icon to jump to those pieces.",
  "Slide the gold handle up or down to browse the chest.",
  "Tap the globe to choose a new world for your animal.",
  "Tap the trash can to clear your animal and start again.",
  "Tap the speaker to turn music and sounds off or back on.",
  "Finish your animal, then tap the egg to make it lay one!",
];
const tipNames = ["drag", "shortcuts", "scroll", "scene", "reset", "mute", "egg"];
let tipIndex = 0;

function showTip() {
  const name = tipNames[tipIndex];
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
  tip.textContent = tips[tipIndex];
  nextTip.textContent = tipIndex === tips.length - 1 ? "Let's play!" : "Next";
}

function endTutorial() {
  tutorial.hidden = true;
  delete stage.dataset.tip;
  tray.querySelector(".tile").focus({preventScroll: true});
}

document.querySelector("#skip-tutorial").onclick = endTutorial;
nextTip.onclick = () => {
  if (++tipIndex === tips.length) endTutorial();
  else showTip();
};
const tutorialKey = "animal-architect-tutorial-seen";
const previewTutorial = new URLSearchParams(location.search).get("tutorial") === "preview";

function showTutorial() {
  if (!previewTutorial) {
    const tutorialSeen = [tutorialKey, "animal-architect-tutorial", "animal-architect-tutorial-v2"]
      .some(key => readPreference(key) === "seen");
    if (tutorialSeen) return;
    savePreference(tutorialKey, "seen");
  }
  tutorial.hidden = false;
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
