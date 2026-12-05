"use strict";

const effects = document.querySelector("#effects");

const activeEffects = new Map();

function resetAnimal(message) {
  for (const [element, {animation, sounds}] of activeEffects) {
    animation.cancel();
    for (const note of sounds) note.stop();
    element.remove();
  }
  activeEffects.clear();
  parts.clear();
  activeDrag = null;
  ghost.hidden = true;
  chest.classList.remove("return-target");
  stopCelebration();
  showWorldHeads();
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
  return animation;
}

reset.onclick = () => {
  if (reset.disabled) return;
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
  tutorialAnimalDeleted();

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
  const animation = animateEffect(egg, frames, {duration}, playSound("egg", duration * impact / 1000));
  tutorialEggLaid(animation);
  announcement.textContent = "Your animal laid an egg!";
};
