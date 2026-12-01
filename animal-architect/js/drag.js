"use strict";

const ghost = document.querySelector("#drag");

let activeDrag = null;
let draggedButton = null;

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
    if (board.classList.contains("celebrate")) stopCelebration();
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
      stopCelebration();
      drawBoard();
      setHighlightedTile(null);
      const index = chests.get(part).tiles.findIndex(tile => tile.dataset.animal === animal);
      showTrayPart(part, index);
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
