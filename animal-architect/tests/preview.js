"use strict";

// Load after js/app.js with no query, ?save=Preview, ?save=preview and ?x=1&save=preview.
window.addEventListener("load", () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const enabled = new URL(location.href).searchParams.get("save") === "preview";
  const play = document.querySelector("#play-mode");
  const add = document.querySelector("#add-animal");
  const muteButton = document.querySelector("#mute");
  const visible = button => button.getClientRects().length > 0;
  const originalSave = savedAnimals.save;
  let writes = 0;
  savedAnimals.save = async () => { writes++; };
  try {
    document.querySelector("#start").click();
    const left = muteButton.getBoundingClientRect().left;
    assert(visible(play) === enabled && !visible(add), "Initial preview visibility");
    const controls = document.querySelector("#play-controls").getBoundingClientRect();
    const chestBounds = chest.getBoundingClientRect();
    assert(enabled ? play.getBoundingClientRect().right < left : left === controls.left, "Left alignment");
    assert(controls.bottom <= chestBounds.top || controls.right <= chestBounds.left, "Clear of chest");
    const pressed = muteButton.getAttribute("aria-pressed");
    muteButton.click();
    assert(muteButton.getAttribute("aria-pressed") !== pressed, "Mute");
    muteButton.click();
    sceneButton.click();
    assert(!sceneOptions.inert, "Open worlds");
    sceneButton.click();
    for (const key of slots.keys()) {
      assert(!visible(add), "Incomplete animal");
      place(key, "tiger");
    }
    assert(visible(play) === enabled && visible(add) === enabled, "Completed preview visibility");
    assert(left === muteButton.getBoundingClientRect().left, "Stable controls");
    const before = JSON.stringify([...parts]);
    const url = location.href;
    let plays = 0;
    play.addEventListener("click", () => plays++);
    add.click();
    assert(!plays, "Add must not activate Play Mode");
    play.click();
    assert(!writes && location.href === url && JSON.stringify([...parts]) === before, "Inactive placeholders");
    layEgg.click();
    assert(effects.querySelector(".laid-egg"), "Lay egg");
    stopCelebration();
    parts.delete("head");
    drawBoard();
    assert(!visible(add) && layEgg.disabled && !reset.disabled, "Removed piece");
    place("head", "tiger");
    reset.click();
    assert(!parts.size && !visible(add) && visible(play) === enabled, "Reset");
    document.body.dataset.previewTest = "passed";
  } catch (error) {
    document.body.dataset.previewTest = error.message;
    throw error;
  } finally {
    savedAnimals.save = originalSave;
  }
});
