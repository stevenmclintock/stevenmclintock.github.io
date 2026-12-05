"use strict";

const tutorialKey = "animal-architect-tutorial-seen";
const tutorialStepKey = "animal-architect-tutorial-step";
const previewTutorial = new URLSearchParams(location.search).get("tutorial") === "preview";
const guide = document.querySelector("#tutorial-guide");
const tutorialSlots = ["head", "body", "tail", "front", "back"];
const tutorialAnimal = worlds.jungle.outline;

let tutorialTask = null;
let tutorialListeners;
let guideAnimation;
let guideTimer;
let guidePointer = null;

function tutorialActive() {
  return tutorialTask !== null;
}

function nextTutorialSlot() {
  return tutorialSlots.find(key => !parts.has(key));
}

function updateTutorialControls() {
  sceneButton.disabled = tutorialActive() && tutorialTask !== "world";
  layEgg.disabled = !animalIsComplete() || (tutorialActive() && tutorialTask !== "egg");
  reset.disabled = parts.size === 0 || (tutorialActive() && tutorialTask !== "delete");
  for (const {button} of slots.values()) button.disabled = tutorialActive();
}

function configureTutorialTray() {
  const active = tutorialActive();
  partShortcuts.querySelectorAll("button").forEach(button => { button.disabled = active; });
  previousPiece.disabled = nextPiece.disabled = active;
  const required = tutorialTask === "assemble" ? partForSlot(nextTutorialSlot()) : null;
  for (const tile of tray.children) {
    tile.disabled = active && (tile.dataset.part !== required || tile.dataset.animal !== tutorialAnimal);
  }
}

function tutorialAllowsDrag(part, animal, origin) {
  return !tutorialActive() || (tutorialTask === "assemble" && !origin &&
    animal === tutorialAnimal && part === partForSlot(nextTutorialSlot()));
}

function tutorialAllowsPlacement(key, animal, origin) {
  return !tutorialActive() || (tutorialTask === "assemble" && !origin &&
    animal === tutorialAnimal && key === nextTutorialSlot());
}

function tutorialDropTarget(x, y) {
  if (tutorialTask !== "assemble") return null;
  const key = nextTutorialSlot();
  const {button} = slots.get(key);
  const box = button.getBoundingClientRect();
  // Use a generous region around the demonstrated attachment point.
  const dx = (x - box.left - box.width / 2) / Math.max(28, box.width * .35);
  const dy = (y - box.top - box.height / 2) / Math.max(28, box.height * .3);
  return Math.hypot(dx, dy) <= 1 ? key : null;
}

function saveTutorialCheckpoint(task = tutorialTask) {
  if (previewTutorial) return;
  savePreference(tutorialStepKey, JSON.stringify({
    task,
    placed: parts.size,
    scene: stage.dataset.scene ?? "jungle",
  }));
}

function tutorialPiecePlaced() {
  if (tutorialTask !== "assemble") return false;
  if (animalIsComplete()) advanceTutorial("world");
  else {
    saveTutorialCheckpoint();
    showTutorialPiece();
  }
  return true;
}

function tutorialPickerChanged() {
  if (tutorialTask === "world") scheduleGuide(sceneOptions.inert ? 200 : 550);
}

function tutorialWorldChanged() {
  if (tutorialTask !== "world") return;
  stopCelebration();
  advanceTutorial("egg");
}

function tutorialEggLaid(animation) {
  if (tutorialTask !== "egg") return;
  advanceTutorial("egg-playing", "delete");
  const enableTrash = () => {
    tutorialTask = "delete";
    updateTutorialControls();
    scheduleGuide(300);
  };
  // An interrupted effect still counts as a successfully laid egg.
  animation.finished.then(enableTrash, enableTrash);
}

function tutorialAnimalDeleted() {
  if (tutorialTask !== "delete" || parts.size) return;
  playSound("tutorialSuccess");
  if (!previewTutorial) savePreference(tutorialKey, "seen");
  tutorialTask = null;
  tutorialListeners.abort();
  stopGuide();
  updateTutorialControls();
  showWorldHeads();
}

function advanceTutorial(task, checkpoint = task) {
  playSound("tutorialSuccess");
  tutorialTask = task;
  saveTutorialCheckpoint(checkpoint);
  updateTutorialControls();
  configureTutorialTray();
  scheduleGuide(450);
}

function showTutorialPiece() {
  const part = partForSlot(nextTutorialSlot());
  const index = animalNames.indexOf(tutorialAnimal);
  showTrayPart(part, index);
  const tile = chests.get(part).tiles[index];
  setHighlightedTile(tile);
  jigglePiece(tile);
  scheduleGuide(420);
}

function stopGuide() {
  clearTimeout(guideTimer);
  guideAnimation?.cancel();
  guide.hidden = true;
}

function scheduleGuide(delay = 220) {
  stopGuide();
  if (!tutorialActive() || guidePointer !== null || document.hidden) return;
  guideTimer = setTimeout(demonstrateGesture, delay);
}

function guidePoint(element) {
  const {left, top, width, height} = element.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
}

function demonstrateGesture() {
  let target;
  let destination;
  switch (tutorialTask) {
    case "assemble":
      target = highlightedTile;
      destination = slots.get(nextTutorialSlot()).button;
      break;
    case "world":
      target = sceneOptions.inert ? sceneButton : sceneOptions.querySelector('[data-scene="farm"]:not(:disabled)');
      break;
    case "egg": target = layEgg; break;
    case "delete": target = reset; break;
  }
  if (!target) return;

  const [x, y] = guidePoint(target);
  const [endX, endY] = destination ? guidePoint(destination) : [x, y];
  guide.hidden = false;
  const angle = !destination && y > innerHeight - guide.offsetHeight ? 180 : 0;
  const pose = (left, top, scale, opacity, offset) => ({
    transform: `translate(${left}px, ${top}px)
      translate(calc(-1 * var(--paw-tip-x)), calc(-1 * var(--paw-tip-y)))
      rotate(${angle}deg) scale(${scale})`,
    opacity, offset,
  });

  if (reducedMotion.matches) {
    guide.style.transform = pose(x, y, 1, 1, 0).transform;
    return;
  }

  const frames = destination ? [
    pose(x + 8, y + 12, 1.06, 0, 0),
    pose(x, y, 1, 1, .1),
    pose(x, y, .88, 1, .19),
    {...pose(x, y, .88, 1, .31), easing: "ease-in-out"},
    pose(endX, endY, .88, 1, .81),
    pose(endX, endY, .88, 1, .86),
    pose(endX, endY + 7, 1.05, 1, .92),
    pose(endX, endY + 13, 1.05, 0, 1),
  ] : [
    pose(x + 8, y + 12, 1.06, 0, 0),
    pose(x, y, 1, 1, .14),
    pose(x, y, .88, 1, .26),
    pose(x, y, .88, 1, .36),
    pose(endX, endY, .88, 1, .73),
    pose(endX, endY + 7, 1.05, 1, .84),
    pose(endX, endY + 13, 1.05, 0, 1),
  ];
  guideAnimation = guide.animate(frames, destination
    ? {duration: 3200}
    : {duration: 1200, easing: "ease-in-out"});
  guideAnimation.addEventListener("finish", () => scheduleGuide(650), {once: true});
}

function listenForTutorialInput() {
  tutorialListeners = new AbortController();
  const options = {capture: true, signal: tutorialListeners.signal};
  window.addEventListener("pointerdown", event => {
    if (!event.isPrimary || !stage.contains(event.target)) return;
    guidePointer = event.pointerId;
    stopGuide();
  }, options);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    window.addEventListener(type, event => {
      if (event.pointerId !== guidePointer) return;
      guidePointer = null;
      scheduleGuide(650);
    }, options);
  }
  window.addEventListener("resize", () => scheduleGuide(), options);
  window.addEventListener("blur", () => {
    guidePointer = null;
    scheduleGuide();
  }, options);
  document.addEventListener("visibilitychange", () => scheduleGuide(), options);
  reducedMotion.addEventListener("change", () => scheduleGuide(), options);
}

function readTutorialCheckpoint() {
  const start = {task: "assemble", placed: 0, scene: "jungle"};
  if (previewTutorial) return start;
  try {
    const saved = JSON.parse(readPreference(tutorialStepKey));
    if (saved?.task === "assemble" && Number.isInteger(saved.placed) &&
        saved.placed >= 0 && saved.placed < tutorialSlots.length) {
      return {...start, placed: saved.placed};
    }
    if (saved?.task === "world") return {...start, task: "world", placed: tutorialSlots.length};
    if (["egg", "delete"].includes(saved?.task) && scenes.includes(saved.scene) && saved.scene !== "jungle") {
      return {...saved, placed: tutorialSlots.length};
    }
  } catch {
    // Legacy step numbers and invalid checkpoints start at the first task.
  }
  return start;
}

function showTutorial() {
  if (!previewTutorial && [tutorialKey, "animal-architect-tutorial", "animal-architect-tutorial-v2"]
    .some(key => readPreference(key) === "seen")) return;

  const {task, placed, scene} = readTutorialCheckpoint();
  tutorialTask = task;
  for (const key of tutorialSlots.slice(0, placed)) parts.set(key, tutorialAnimal);
  selectWorld(scene);
  listenForTutorialInput();
  if (task === "assemble") showTutorialPiece();
  else {
    configureTutorialTray();
    scheduleGuide(400);
  }
}
