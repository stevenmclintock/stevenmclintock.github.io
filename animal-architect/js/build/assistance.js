"use strict";

const assistanceTimings = Object.freeze({
  onboarding: Object.freeze({highlight: 0, jiggle: 3000, paw: 6000}),
  normal: Object.freeze({highlight: 2000, jiggle: 4000, paw: 8000}),
});
const assistanceBrowsePause = 2000;
const assistancePawCooldown = 15000;
const firstAnimalKey = "animal-architect-first-animal";
const assistancePaw = document.querySelector("#assistance-paw");

let firstAnimalComplete = readPreference(firstAnimalKey) === "yes";
let assistanceStarted = false;
const assistanceTimers = new Set();
let assistanceTile = null;
let pawAnimation;
let lastPawAt = -Infinity;
let missedPiece = null;
let latestPlacedAnimal = null;
const assistancePointers = new Set();

function startAssistance() {
  // Earlier completed tutorials also required completing an animal.
  if (!firstAnimalComplete && ["animal-architect-tutorial-seen", "animal-architect-tutorial",
    "animal-architect-tutorial-v2"].some(key => readPreference(key) === "seen")) {
    rememberFirstAnimal();
  }
  assistanceStarted = true;
  restartAssistance();
}

function rememberFirstAnimal() {
  firstAnimalComplete = true;
  savePreference(firstAnimalKey, "yes");
}

function assistancePiecePlaced(animal) {
  latestPlacedAnimal = animal;
  if (!firstAnimalComplete && animalIsComplete()) rememberFirstAnimal();
  assistanceBoardChanged(true);
}

function assistanceBoardChanged(advanceChest = false) {
  if (![...parts.values()].includes(latestPlacedAnimal)) latestPlacedAnimal = null;
  missedPiece = null;
  if (advanceChest && !animalIsComplete()) {
    const {part, animal} = assistanceCandidate();
    showTrayAnimal(part, animal);
  }
  restartAssistance();
}

function assistanceDragMissed(part, animal) {
  missedPiece = {part, animal};
  restartAssistance(true);
}

function stopAssistance() {
  for (const timer of assistanceTimers) clearTimeout(timer);
  assistanceTimers.clear();
  assistanceTile?.classList.remove("assistance-highlight");
  assistanceTile = null;
  pieceJiggle?.cancel();
  pawAnimation?.cancel();
  assistancePaw.hidden = true;
}

function canAssist() {
  return assistanceStarted && !document.hidden &&
    !assistancePointers.size && !activeDrag && sceneOptions.inert && !board.inert && !animalIsComplete();
}

function assistanceCandidate() {
  const empty = [...slots.keys()].filter(key => !parts.has(key));
  const missedSlot = missedPiece && empty.find(key => partForSlot(key) === missedPiece.part);
  if (missedSlot) return {...missedPiece, key: missedSlot};
  const selected = highlightedTile?.dataset;
  const selectedSlot = selected && empty.find(key => partForSlot(key) === selected.part);
  if (selectedSlot) return {key: selectedSlot, part: selected.part, animal: selected.animal};
  const part = trayKinds.find(kind => empty.some(key => partForSlot(key) === kind));
  const animal = latestPlacedAnimal ?? [...parts.values()].at(-1) ??
    firstWorldAnimal(stage.dataset.scene ?? "jungle");
  return {key: empty.find(key => partForSlot(key) === part), part, animal};
}

function restartAssistance(afterInput = false) {
  stopAssistance();
  if (!canAssist()) return;

  const timings = firstAnimalComplete ? assistanceTimings.normal : assistanceTimings.onboarding;
  const candidate = assistanceCandidate();
  const highlight = () => {
    const selected = highlightedTile?.dataset;
    if (selected?.part === candidate.part && selected.animal === candidate.animal) {
      assistanceTile = highlightedTile;
    } else {
      if (selected && !missedPiece) return;
      showTrayAnimal(candidate.part, candidate.animal);
      assistanceTile = tray.firstElementChild;
    }
    assistanceTile.classList.add("assistance-highlight");
  };
  const schedule = (delay, action) => {
    if (!delay) {
      action();
      return;
    }
    const timer = setTimeout(() => {
      assistanceTimers.delete(timer);
      if (canAssist()) action();
    }, delay);
    assistanceTimers.add(timer);
  };

  schedule(Math.max(timings.highlight, afterInput ? assistanceBrowsePause : 0), highlight);
  schedule(timings.jiggle, () => {
    if (assistanceTile) jigglePiece(assistanceTile);
  });
  const showPaw = () => {
    if (!assistanceTile || !tray.contains(assistanceTile) || parts.has(candidate.key)) return;
    lastPawAt = performance.now();
    missedPiece = null;
    demonstrateAssistanceDrag(assistanceTile, slots.get(candidate.key).button);
    schedule(assistancePawCooldown, showPaw);
  };
  const cooldownRemaining = lastPawAt + assistancePawCooldown - performance.now();
  schedule(Math.max(timings.paw, cooldownRemaining), showPaw);
}

function demonstrateAssistanceDrag(source, destination) {
  const center = element => {
    const {left, top, width, height} = element.getBoundingClientRect();
    return [left + width / 2, top + height / 2];
  };
  const [x, y] = center(source);
  const [endX, endY] = center(destination);
  const pose = (left, top, scale, opacity, offset) => ({
    transform: `translate(${left}px, ${top}px)
      translate(calc(-1 * var(--paw-tip-x)), calc(-1 * var(--paw-tip-y)))
      scale(${scale})`,
    opacity, offset,
  });
  assistancePaw.hidden = false;
  const frames = reducedMotion.matches ? [
    pose(x, y, 1, 1, 0), pose(x, y, 1, 1, 1),
  ] : [
    pose(x + 4, y + 6, 1.06, 0, 0),
    pose(x, y, 1, 1, .1),
    pose(x, y, .88, 1, .19),
    {...pose(x, y, .88, 1, .31), easing: "ease-in-out"},
    pose(endX, endY, .88, 1, .81),
    pose(endX, endY, .88, 1, .86),
    pose(endX, endY + 4, 1.05, 1, .92),
    pose(endX, endY + 7, 1.05, 0, 1),
  ];
  const animation = assistancePaw.animate(frames, {duration: reducedMotion.matches ? 1200 : 3200});
  pawAnimation = animation;
  animation.addEventListener("finish", () => {
    if (pawAnimation === animation) assistancePaw.hidden = true;
  }, {once: true});
}

stage.addEventListener("pointerdown", event => {
  assistancePointers.add(event.pointerId);
  stopAssistance();
}, true);
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(type, event => assistancePointers.delete(event.pointerId), true);
  window.addEventListener(type, () => {
    if (!assistanceTimers.size) restartAssistance(true);
  });
}
stage.addEventListener("click", event => {
  // Drag handling already consumed the click and started the next idle period.
  if (!event.cancelBubble) restartAssistance(true);
}, true);
stage.addEventListener("keydown", () => restartAssistance(true), true);
stage.addEventListener("wheel", () => restartAssistance(true), {passive: true});
window.addEventListener("resize", () => restartAssistance(true));
window.addEventListener("focus", () => restartAssistance(true));
window.addEventListener("blur", () => {
  assistancePointers.clear();
  stopAssistance();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) assistancePointers.clear();
  restartAssistance(true);
});
reducedMotion.addEventListener("change", () => restartAssistance(true));
