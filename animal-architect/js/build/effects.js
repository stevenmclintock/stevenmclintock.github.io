"use strict";

const effects = document.querySelector("#effects");

const activeEffects = new Map();

function resetAnimal(message) {
  for (const [element, animation] of activeEffects) {
    animation.cancel();
    element.remove();
  }
  activeEffects.clear();
  parts.clear();
  activeDrag = null;
  ghost.hidden = true;
  chest.classList.remove("return-target");
  stopCelebration();
  showWorldChest();
  drawBoard();
  assistanceBoardChanged();
  announcement.textContent = message;
}

function animateEffect(element, frames, timing) {
  effects.append(element);
  const animation = element.animate(frames, timing);
  activeEffects.set(element, animation);
  const release = () => {
    if (activeEffects.delete(element)) element.remove();
  };
  animation.addEventListener("finish", release, {once: true});
  animation.addEventListener("cancel", release, {once: true});
  return animation;
}

reset.onclick = () => {
  if (reset.disabled || reset.inert || stage.inert || activeDrag || !animalIsComplete()) return;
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
