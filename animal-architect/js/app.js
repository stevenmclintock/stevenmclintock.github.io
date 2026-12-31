"use strict";

// Classic deferred scripts keep the game playable directly from index.html.

const modeToggle = document.querySelector("#mode-toggle");
// Never hide the switch unlocked by a save while this startup read was pending.
savedAnimals.getAll().then(records => {
  if (records.some(resolveSavedAnimal)) modeToggle.hidden = false;
}).catch(error => console.warn("Could not check saved animals", error));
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

const playIcon = document.querySelector("#play-mode");
const playWorld = document.querySelector("#play-world");
const playCamera = createPlayCamera(playWorld, document.querySelector("#play-navigation"));
const buildElements = [board, chest, addAnimal, reset, document.querySelector("#scene-picker")];
let switchingMode = false;

modeToggle.onclick = () => switchMode(stage.dataset.mode === "build" ? "play" : "build");

async function switchMode(mode) {
  if (stage.dataset.mode === mode) return;
  if (modeToggle.hidden || switchingMode || stage.inert || activeDrag || welcome.open) return;
  switchingMode = true;
  const enteringPlay = mode === "play";
  if (enteringPlay) {
    for (const element of buildElements) element.inert = true;
    stopAssistance();
    stopCelebration();
    playCamera.prepare();
  } else {
    playCamera.stop();
  }

  stage.dataset.mode = mode;
  stage.setAttribute("aria-label", enteringPlay ? "Play World" : "Build your animal");
  modeToggle.setAttribute("aria-checked", enteringPlay);
  modeToggle.title = enteringPlay ? "Switch to Build mode" : "Switch to Play mode";

  // CSS may skip or cancel travel when the motion preference changes.
  await Promise.allSettled(playWorld.getAnimations().map(animation => animation.finished));
  if (enteringPlay) {
    playCamera.start();
  } else {
    for (const element of buildElements) element.inert = false;
    restartAssistance(true);
  }
  switchingMode = false;
}

if (location.protocol !== "file:" && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
