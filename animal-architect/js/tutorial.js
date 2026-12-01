"use strict";

const tutorial = document.querySelector("#tutorial");
const tip = document.querySelector("#tutorial-tip");
const demo = document.querySelector("#tutorial-demo");
const nextTip = document.querySelector("#next-tip");
const spotlight = document.querySelector("#tutorial-spotlight");
const tips = [
  {name: "place", target: tray, text: "Tap a piece to highlight it. Tap it again to place it, or drag it onto the animal."},
  {name: "shortcuts", target: partShortcuts, text: "Tap a chest marked with a head, body, tail or leg to open it."},
  {name: "browse", target: carousel, text: "Tap the arrows to look through the pieces in this chest."},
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
  const {target} = tips[tipIndex];
  const bounds = target.getBoundingClientRect();
  const stageBounds = stage.getBoundingClientRect();
  const padding = 5;
  Object.assign(spotlight.style, {
    left: bounds.left - stageBounds.left - padding + "px",
    top: bounds.top - stageBounds.top - padding + "px",
    width: bounds.width + 2 * padding + "px",
    height: bounds.height + 2 * padding + "px",
  });
}

window.addEventListener("resize", updateSpotlight);

function showTip() {
  const {name, text} = tips[tipIndex];
  stage.dataset.tip = name;
  demo.replaceChildren();
  if (name === "place") {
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
  } else if (name === "browse") {
    for (const side of ["previous", "next"]) {
      const arrow = document.createElement("span");
      arrow.className = "carousel-arrow " + side;
      demo.append(arrow);
    }
  } else if (name === "scene") {
    demo.append(sceneButton.querySelector("svg").cloneNode(true));
  } else {
    const icon = makeImage();
    const tipIcons = {reset: "assets/trash.svg", mute: audioIcons.on, egg: "assets/egg.svg"};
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
    tray.firstElementChild.focus({preventScroll: true});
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
