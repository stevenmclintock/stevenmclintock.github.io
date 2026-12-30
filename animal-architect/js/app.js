"use strict";

// Classic deferred scripts keep the game playable directly from index.html.

const playPreview = document.querySelector("#play-preview");
if (savePreview) {
  // Never hide a portal unlocked by a save while this startup read was pending.
  savedAnimals.getAll().then(records => {
    if (records.some(resolveSavedAnimal)) playPreview.hidden = false;
  }).catch(error => console.warn("Could not check saved animals", error));
}
showWorldChest();

const welcome = document.querySelector("#welcome");

welcome.addEventListener("cancel", event => event.preventDefault());
document.querySelector("#start").onclick = () => {
  startGameAudio();
  welcome.close();
  startAssistance();
};
welcome.showModal();

drawBoard();

const modeButton = document.querySelector("#play-mode");
const playWorld = document.querySelector("#play-world");
const playCamera = createPlayCamera(playWorld, document.querySelector("#play-navigation"));
const buildElements = [board, chest, addAnimal, layEgg, reset, document.querySelector("#scene-picker")];
let switchingMode = false;

modeButton.onclick = async () => {
  if (!savePreview || playPreview.hidden || switchingMode || stage.inert || activeDrag || welcome.open) return;
  switchingMode = true;
  const enteringPlay = stage.dataset.mode === "build";
  if (enteringPlay) {
    for (const element of buildElements) element.inert = true;
    stopAssistance();
    stopCelebration();
  } else {
    playCamera.stop();
  }

  stage.dataset.mode = enteringPlay ? "play" : "build";
  stage.setAttribute("aria-label", enteringPlay ? "Play World" : "Build your animal");
  modeButton.title = enteringPlay ? "Build Mode" : "Play Mode";
  modeButton.setAttribute("aria-label", modeButton.title);

  if (!reducedMotion.matches) {
    modeButton.querySelector(".portal-view").animate(
      [{opacity: 1}, {opacity: .35}],
      {duration: 480, easing: "ease-out"}
    );
  }

  // CSS may skip or cancel travel when the motion preference changes.
  await Promise.allSettled(playWorld.getAnimations().map(animation => animation.finished));
  if (enteringPlay) {
    playCamera.start();
  } else {
    for (const element of buildElements) element.inert = false;
    restartAssistance(true);
  }
  switchingMode = false;
};

if (location.protocol !== "file:" && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
