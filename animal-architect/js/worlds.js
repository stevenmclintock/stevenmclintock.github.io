"use strict";

const sceneButton = document.querySelector("#scene");
const sceneOptions = document.querySelector("#scene-options");

function setScenePicker(open) {
  sceneButton.setAttribute("aria-expanded", String(open));
  sceneOptions.inert = !open;
  if (!open && sceneOptions.contains(document.activeElement)) sceneButton.focus();
  tutorialPickerChanged();
}

function positionSceneOption(option, index, prefix, columns) {
  const rows = Math.ceil(scenes.length / columns);
  const row = Math.floor(index / columns);
  const rowSize = Math.min(columns, scenes.length - row * columns);
  option.style.setProperty("--" + prefix + "-row", rows - 1 - row);
  option.style.setProperty("--" + prefix + "-column", index % columns - (rowSize - 1) / 2);
}

for (const [index, scene] of scenes.entries()) {
  const {label} = worlds[scene];
  const option = makeButton(label + " world");
  const icon = makeImage();
  icon.src = sceneIcon(scene);
  option.className = "glass-button";
  option.dataset.scene = scene;
  positionSceneOption(option, index, "grid", 3);
  positionSceneOption(option, index, "short", Math.ceil(scenes.length / 2));
  option.style.setProperty("--reveal-delay", index * 22 + "ms");
  option.disabled = index === 0;
  option.append(icon);
  option.onclick = () => {
    if (option.disabled || sceneOptions.inert) return;
    selectWorld(scene);
    tutorialWorldChanged();
  };
  sceneOptions.append(option);
}

function selectWorld(scene) {
  stage.dataset.scene = scene;
  const background = new URL(sceneImage(scene), document.baseURI).href;
  stage.style.setProperty("--scene-image", 'url("' + background + '")');
  for (const button of sceneOptions.children) button.disabled = button.dataset.scene === scene;
  setScenePicker(false);
  if (parts.size === 0) showWorldChest();
  drawBoard();
  announcement.textContent = worlds[scene].label + " world.";
}

sceneButton.onclick = () => {
  if (!sceneButton.disabled) setScenePicker(sceneOptions.inert);
};
document.addEventListener("pointerdown", event => {
  if (!sceneOptions.inert && !event.target.closest("#scene-picker")) setScenePicker(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !sceneOptions.inert) setScenePicker(false);
});
