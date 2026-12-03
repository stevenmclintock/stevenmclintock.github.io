"use strict";

const sceneButton = document.querySelector("#scene");
const sceneOptions = document.querySelector("#scene-options");

function setScenePicker(open) {
  sceneButton.setAttribute("aria-expanded", String(open));
  sceneOptions.inert = !open;
  if (!open && sceneOptions.contains(document.activeElement)) sceneButton.focus();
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
  positionSceneOption(option, index, "grid", 3);
  positionSceneOption(option, index, "short", Math.ceil(scenes.length / 2));
  option.style.setProperty("--reveal-delay", index * 22 + "ms");
  option.disabled = index === 0;
  option.append(icon);
  option.onclick = () => {
    stage.dataset.scene = scene;
    const background = new URL(sceneImage(scene), document.baseURI).href;
    stage.style.setProperty("--scene-image", 'url("' + background + '")');
    setScenePicker(false);
    for (const button of sceneOptions.children) button.disabled = button === option;
    if (parts.size === 0) showWorldHeads();
    drawBoard();
    announcement.textContent = label + " world.";
  };
  sceneOptions.append(option);
}

sceneButton.onclick = () => setScenePicker(sceneOptions.inert);
document.addEventListener("pointerdown", event => {
  if (!event.target.closest("#scene-picker")) setScenePicker(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !sceneOptions.inert) setScenePicker(false);
});
