"use strict";

const ghost = document.querySelector("#drag");
const dragThreshold = 8;
const placedDragThreshold = 3;
const dropPadding = {min: 24, max: 48, fraction: .075};

let activeDrag = null;
let draggedButton = null;

const ghostImage = makeImage();
ghost.append(ghostImage);

function beginDrag(event, part, animal, origin = null, button = event.currentTarget) {
  if (board.inert || (origin && board.classList.contains("gallop")) || activeDrag || !event.isPrimary || event.button !== 0) return;
  const {pointerId, clientX, clientY} = event;
  button.setPointerCapture(pointerId);
  activeDrag = {pointerId, clientX, clientY, button, part, animal, origin, moved: false};
}

stage.addEventListener("pointerdown", event => {
  if (event.isPrimary) draggedButton = null;
  prepareAudio();
}, {capture: true, passive: true});

stage.addEventListener("pointerdown", event => {
  if (board.inert || !sceneOptions.inert || board.classList.contains("gallop") || activeDrag ||
      !event.isPrimary || event.button !== 0) return;
  if (event.target !== stage && !board.contains(event.target)) return;
  const key = placedPieceAt(event.clientX, event.clientY);
  if (!key) return;
  const {button, part} = slots.get(key);
  beginDrag(event, part, parts.get(key), key, button);
});

stage.addEventListener("pointermove", event => {
  if (event.pointerId !== activeDrag?.pointerId) return;
  const {clientX, clientY} = event;
  const {origin, button} = activeDrag;
  if (!activeDrag.moved) {
    const dx = clientX - activeDrag.clientX;
    const dy = clientY - activeDrag.clientY;
    if (Math.hypot(dx, dy) < (origin ? placedDragThreshold : dragThreshold)) return;
    activeDrag.moved = true;
    if (origin) {
      const {image, outlineSlot} = slots.get(origin);
      const {left, top, width, height} = image.getBoundingClientRect();
      activeDrag.offsetX = left + width / 2 - activeDrag.clientX;
      activeDrag.offsetY = top + height / 2 - activeDrag.clientY;
      ghost.classList.add("placed-piece");
      ghostImage.style.width = width + "px";
      ghostImage.style.height = height + "px";
      ghostImage.style.clipPath = getComputedStyle(image).clipPath;
      button.classList.add("dragging");
      outlineSlot.hidden = false;
    }
    if (board.classList.contains("celebrate")) stopCelebration();
    ghostImage.src = animalAsset(activeDrag.animal, activeDrag.part);
    highlightTargets();
    if (audio?.state === "running") playSound("lift");
  }
  ghost.style.left = (clientX + (activeDrag.offsetX ?? 0)) + "px";
  ghost.style.top = (clientY + (activeDrag.offsetY ?? 0)) + "px";
  ghost.hidden = false;
  const destination = dragDestination(clientX, clientY);
  chest.classList.toggle("return-target", destination === chest && Boolean(activeDrag.origin));
  board.classList.toggle("drop-target", destination === board);
});

function distanceToRegion({left, right, top, bottom}, x, y) {
  return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
}

function outlineBounds() {
  const pieces = Array.from(slots, ([key, {image, outlineImage}]) => {
    const sprite = parts.has(key) ? image : outlineImage;
    return fittedSpriteBounds(sprite);
  });
  return {
    left: Math.min(...pieces.map(piece => piece.left)),
    right: Math.max(...pieces.map(piece => piece.right)),
    top: Math.min(...pieces.map(piece => piece.top)),
    bottom: Math.max(...pieces.map(piece => piece.bottom)),
  };
}

function dragDestination(x, y) {
  const stageBounds = stage.getBoundingClientRect();
  if (distanceToRegion(stageBounds, x, y)) return null;
  const padding = Math.max(dropPadding.min, Math.min(dropPadding.max,
    Math.min(stageBounds.width, stageBounds.height) * dropPadding.fraction));
  const chestBounds = chest.getBoundingClientRect();
  const animalBounds = outlineBounds();
  const chestDistance = distanceToRegion(chestBounds, x, y);
  const animalDistance = distanceToRegion(animalBounds, x, y);

  // The chest is drawn over the outline where their visible regions meet.
  if (chestDistance === 0) return chest;
  if (animalDistance === 0) return board;
  if (chestDistance === animalDistance) return null;

  const nearest = chestDistance < animalDistance ? chest : board;
  const distance = Math.min(chestDistance, animalDistance);
  if (distance <= padding) return nearest;
  if (distance > 2 * padding) return null;
  const bounds = nearest === chest ? chestBounds : animalBounds;
  // Test the sprite at the release point, which may differ from its last move.
  const {width, height} = ghost.getBoundingClientRect();
  return x + width / 2 > bounds.left && x - width / 2 < bounds.right &&
    y + height / 2 > bounds.top && y - height / 2 < bounds.bottom ? nearest : null;
}

// Pointer capture retargets the click after a drag to its source button.
stage.addEventListener("click", event => {
  if (event.detail === 0 || !draggedButton?.contains(event.target)) return;
  draggedButton = null;
  event.stopPropagation();
}, true);

function attachmentSlot(part, x, y, preferEmpty) {
  if (part !== "leg") return part;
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
  const {part, animal, button, moved, origin, clientX: startX, clientY: startY} = activeDrag;
  activeDrag = null;
  if (!moved) return;
  const {clientX, clientY} = event;
  const destination = event.type === "pointerup" ? dragDestination(clientX, clientY) : null;
  ghost.hidden = true;
  if (origin) {
    button.classList.remove("dragging");
    slots.get(origin).outlineSlot.hidden = parts.has(origin);
    ghost.classList.remove("placed-piece");
    ghostImage.removeAttribute("style");
  }
  chest.classList.remove("return-target");
  board.classList.remove("drop-target");
  if (event.type === "pointerup") {
    draggedButton = button;
    if (origin && destination === chest) {
      parts.delete(origin);
      stopCelebration();
      drawBoard();
      if (parts.size === 0) {
        showWorldChest();
      } else {
        setHighlightedTile(null);
        showTrayAnimal(part, animal);
      }
      assistanceBoardChanged();
      playSound("return");
      announcement.textContent = pieceLabel(animal, slots.get(origin).label) + " returned to the chest";
      return;
    }
    if (destination === board) {
      let x = clientX;
      let y = clientY;
      if (origin && part === "leg") {
        // A grab near a leg's edge should carry that same offset to its snap point.
        const {left, top, width, height} = button.getBoundingClientRect();
        x += left + width / 2 - startX;
        y += top + height / 2 - startY;
      }
      place(attachmentSlot(part, x, y, !origin), animal, origin);
      return;
    }
  }
  if (!origin && event.type === "pointerup") assistanceDragMissed(part, animal);
  highlightTargets();
}

for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  stage.addEventListener(event, endDrag);
}
