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
let suggestPortal = false;
const assistanceTimers = new Set();
let assistanceJiggle;
let assistanceTarget = null;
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

function suggestPlayMode() {
  suggestPortal = true;
  restartAssistance();
}

function assistanceBoardChanged(advanceChest = false) {
  suggestPortal = false;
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
  assistanceTarget?.classList.remove("assistance-highlight");
  assistanceTarget = null;
  assistanceJiggle?.cancel();
  pawAnimation?.cancel();
  assistancePaw.hidden = true;
}

function canAssist() {
  return assistanceStarted && !document.hidden &&
    !assistancePointers.size && !activeDrag && sceneOptions.inert && !board.inert && !stage.inert &&
    (!animalIsComplete() || saveHintAvailable());
}

function saveHintAvailable() {
  return savePreview && !addAnimal.disabled && !addAnimal.closest("[hidden], [inert]") &&
    addAnimal.getClientRects().length > 0;
}

// Build Mode and its controls may be hidden or made inert independently of input.
const saveAvailability = new MutationObserver(() => {
  if (!animalIsComplete()) return;
  if (!saveHintAvailable()) stopAssistance();
  else if (!assistanceTimers.size) restartAssistance();
});
for (let element = addAnimal; element; element = element.parentElement) {
  saveAvailability.observe(element, {attributeFilter: ["hidden", "disabled", "inert"]});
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
  const saving = animalIsComplete();
  const tapTarget = saving ? addAnimal : suggestPortal ? modeButton : null;
  const candidate = tapTarget ? null : assistanceCandidate();
  const highlight = () => {
    if (tapTarget) {
      assistanceTarget = tapTarget;
    } else {
      const selected = highlightedTile?.dataset;
      if (selected?.part === candidate.part && selected.animal === candidate.animal) {
        assistanceTarget = highlightedTile;
      } else {
        if (selected && !missedPiece) return;
        showTrayAnimal(candidate.part, candidate.animal);
        assistanceTarget = tray.firstElementChild;
      }
    }
    assistanceTarget.classList.add("assistance-highlight");
  };
  const schedule = (delay, action) => {
    if (!delay) {
      action();
      return;
    }
    const timer = setTimeout(() => {
      assistanceTimers.delete(timer);
      if (canAssist() && saving === animalIsComplete()) action();
      else stopAssistance();
    }, delay);
    assistanceTimers.add(timer);
  };

  schedule(Math.max(timings.highlight, afterInput ? assistanceBrowsePause : 0), highlight);
  schedule(timings.jiggle, () => {
    if (assistanceTarget) jiggleSuggestion(assistanceTarget);
  });
  const showPaw = () => {
    if (!assistanceTarget || (!tapTarget && (!tray.contains(assistanceTarget) || parts.has(candidate.key)))) return;
    lastPawAt = performance.now();
    missedPiece = null;
    const source = assistanceTarget === modeButton ? modeButton.querySelector(".portal-view") : assistanceTarget;
    demonstrateAssistance(source, tapTarget ? null : slots.get(candidate.key).button);
    schedule(assistancePawCooldown, showPaw);
  };
  const cooldownRemaining = lastPawAt + assistancePawCooldown - performance.now();
  schedule(Math.max(timings.paw, cooldownRemaining), showPaw);
}

function jiggleSuggestion(target) {
  if (reducedMotion.matches) return;
  assistanceJiggle?.cancel();
  assistanceJiggle = target.firstElementChild.animate([
    {transform: "none", easing: "ease-in-out"},
    {transform: "rotate(-4.5deg) scale(1.045)", easing: "ease-in-out"},
    {transform: "rotate(4deg) scale(1.065)", easing: "ease-in-out"},
    {transform: "rotate(-2deg) scale(1.03)", easing: "ease-in-out"},
    {transform: "none"},
  ], {duration: 900, iterations: Infinity});
}

function demonstrateAssistance(source, destination) {
  const center = element => {
    const {left, top, width, height} = element.getBoundingClientRect();
    return [left + width / 2, top + height / 2];
  };
  const [x, y] = center(source);
  const [endX, endY] = destination ? center(destination) : [x, y];
  const pose = (left, top, scale, opacity, offset) => ({
    transform: `translate(${left}px, ${top}px)
      translate(calc(-1 * var(--paw-tip-x)), calc(-1 * var(--paw-tip-y)))
      scale(${scale})`,
    opacity, offset,
  });
  assistancePaw.hidden = false;
  const frames = reducedMotion.matches ? [
    pose(x, y, 1, 1, 0), pose(x, y, 1, 1, 1),
  ] : !destination ? [
    // Hold the toe over the control and press twice without travelling.
    pose(x, y, 1.06, 0, 0),
    pose(x, y, 1.06, 1, .14),
    pose(x, y, .82, 1, .27),
    pose(x, y, 1.06, 1, .43),
    pose(x, y, 1.06, 1, .54),
    pose(x, y, .82, 1, .67),
    pose(x, y, 1.06, 1, .83),
    pose(x, y, 1.06, 0, 1),
  ].map(frame => ({...frame, easing: "ease-in-out"})) : [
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

// A new interaction ends the invitation, even if the board is still empty.
stage.addEventListener("pointerdown", event => {
  suggestPortal = false;
  assistancePointers.add(event.pointerId);
  stopAssistance();
}, true);
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(type, event => assistancePointers.delete(event.pointerId), true);
  window.addEventListener(type, () => {
    if (!assistanceTimers.size) restartAssistance(true);
  });
}
function resumeBuildHints(event) {
  suggestPortal = false;
  // Drag handling already consumed the click and started the next idle period.
  if (!event.cancelBubble) restartAssistance(true);
}
stage.addEventListener("click", resumeBuildHints, true);
stage.addEventListener("keydown", resumeBuildHints, true);
stage.addEventListener("wheel", resumeBuildHints, {passive: true});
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
