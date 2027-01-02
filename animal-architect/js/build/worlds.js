"use strict";

const sceneButton = document.querySelector("#scene");
const sceneOptions = document.querySelector("#scene-options");

function setScenePicker(open) {
  sceneButton.setAttribute("aria-expanded", String(open));
  sceneOptions.inert = !open;
  if (!open && sceneOptions.contains(document.activeElement)) sceneButton.focus();
  restartAssistance();
}

function positionSceneOption(option, index, prefix, columns) {
  const count = scenes.length - 1;
  const rows = Math.ceil(count / columns);
  const row = Math.floor(index / columns);
  const rowSize = Math.min(columns, count - row * columns);
  option.style.setProperty("--" + prefix + "-row", rows - 1 - row);
  option.style.setProperty("--" + prefix + "-column", index % columns - (rowSize - 1) / 2);
}

for (const scene of scenes) {
  const {label} = worlds[scene];
  const option = makeButton(label + " world");
  const icon = makeImage();
  icon.src = sceneIcon(scene);
  option.className = "glass-button";
  option.dataset.scene = scene;
  option.append(icon);
  option.onclick = () => {
    if (option.hidden || sceneOptions.inert) return;
    selectWorld(scene);
  };
  sceneOptions.append(option);
}

function layoutSceneOptions(active) {
  let index = 0;
  for (const option of sceneOptions.children) {
    option.hidden = option.dataset.scene === active;
    if (option.hidden) continue;
    positionSceneOption(option, index, "grid", 3);
    positionSceneOption(option, index, "short", Math.ceil((scenes.length - 1) / 2));
    option.style.setProperty("--reveal-delay", index * 22 + "ms");
    index++;
  }
}
layoutSceneOptions(scenes[0]);

function selectWorld(scene) {
  stage.dataset.scene = scene;
  const background = new URL(sceneImage(scene), document.baseURI).href;
  stage.style.setProperty("--scene-image", 'url("' + background + '")');
  setScenePicker(false);
  layoutSceneOptions(scene);
  if (parts.size === 0) showWorldChest();
  drawBoard();
  assistanceBoardChanged();
  announcement.textContent = worlds[scene].label + " world.";
}

sceneButton.onclick = () => {
  if (!sceneButton.disabled) setScenePicker(sceneOptions.inert);
};
document.addEventListener("pointerdown", event => {
  if (!sceneOptions.inert && !event.target.closest("#scene-picker, #mode-toggle") && !board.inert) setScenePicker(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !board.inert && !sceneOptions.inert) setScenePicker(false);
});
